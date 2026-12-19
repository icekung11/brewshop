package com.brewspace.store;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
class Sessions {
    record Credentials(String email, String password, String displayName) {}
    record User(UUID id, String email, String displayName, List<String> roles) {}
    record Tokens(String accessToken, String refreshToken, String tokenType, int expiresIn, User user) {}
    record Account(UUID id, Set<String> roles) {
        UUID require(String... allowed) {
            if (Arrays.stream(allowed).noneMatch(roles::contains))
                throw new StoreFailure(403, "FORBIDDEN", "ไม่มีสิทธิ์ดำเนินการ");
            return id;
        }
    }

    private final JdbcTemplate db;
    private final GoogleAuthVerifier googleVerifier;
    private final BCryptPasswordEncoder encoder = new BCryptPasswordEncoder();
    private final SecureRandom random = new SecureRandom();
    private final String dummyHash = encoder.encode("unused-login-check");

    @org.springframework.beans.factory.annotation.Autowired
    Sessions(JdbcTemplate db, GoogleAuthVerifier googleVerifier) {
        this.db = db;
        this.googleVerifier = googleVerifier;
    }

    Sessions(JdbcTemplate db) {
        this(db, null);
    }

    Tokens register(Credentials input) {
        String email = email(input);
        String name = StoreController.required(input.displayName(), 120);
        if (input.password().length() < 8) throw StoreFailure.bad("รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร");
        UUID id = UUID.randomUUID();
        db.update("insert into users(id,email,password_hash,display_name) values (?,?,?,?)",
            id, email, encoder.encode(input.password()), name);
        db.update("insert into user_roles values (?, 'CUSTOMER')", id);
        return issue(id);
    }

    Tokens login(Credentials input) {
        var users = db.queryForList("select id,password_hash,active from users where email=?", email(input));
        var user = users.isEmpty() ? Map.<String,Object>of() : users.getFirst();
        boolean valid = encoder.matches(input.password(), (String) user.getOrDefault("password_hash", dummyHash));
        if (!valid || !Boolean.TRUE.equals(user.get("active"))) throw StoreFailure.unauthorized();
        return issue((UUID) user.get("id"));
    }

    GoogleAuthVerifier.Config googleConfig() {
        if (googleVerifier == null) return new GoogleAuthVerifier.Config(false, "");
        return googleVerifier.config();
    }

    Tokens loginWithGoogle(GoogleAuthVerifier.Input input) {
        if (googleVerifier == null) throw StoreFailure.bad("ระบบเข้าสู่ระบบด้วย Google ยังไม่พร้อมใช้งาน");
        GoogleAuthVerifier.Identity identity = googleVerifier.verify(input);

        var bySub = db.queryForList("select id,active from users where google_sub=? for update", identity.sub());
        if (!bySub.isEmpty()) {
            var existing = bySub.getFirst();
            if (!Boolean.TRUE.equals(existing.get("active"))) throw StoreFailure.unauthorized();
            return issue((UUID) existing.get("id"));
        }

        var byEmail = db.queryForList("select id,active,google_sub from users where email=? for update", identity.email());
        if (!byEmail.isEmpty()) {
            var existing = byEmail.getFirst();
            if (!Boolean.TRUE.equals(existing.get("active"))) throw StoreFailure.unauthorized();
            Object currentSub = existing.get("google_sub");
            if (currentSub != null && !identity.sub().equals(currentSub)) {
                throw StoreFailure.conflict("อีเมลนี้เชื่อมกับบัญชี Google อื่นอยู่แล้ว");
            }
            UUID existingId = (UUID) existing.get("id");
            if (currentSub == null) {
                db.update("update users set google_sub=? where id=?", identity.sub(), existingId);
            }
            return issue(existingId);
        }

        UUID id = UUID.randomUUID();
        String randomHash = encoder.encode(UUID.randomUUID() + ":" + UUID.randomUUID());
        db.update(
            "insert into users(id,email,password_hash,display_name,google_sub,auth_provider) values (?,?,?,?,?,'GOOGLE')",
            id, identity.email(), randomHash, identity.displayName(), identity.sub());
        db.update("insert into user_roles values (?, 'CUSTOMER')", id);
        return issue(id);
    }

    Tokens refresh(String token) {
        var prior = find(token, "r_", true);
        var next = issue((UUID) prior.get("user_id"));
        db.update("""
            update refresh_tokens set revoked_at=now(), replaced_by=
              (select id from refresh_tokens where token_hash=?)
            where id=?
            """, hash(next.refreshToken()), prior.get("id"));
        revokeAccess(token);
        return next;
    }

    void logout(String token) {
        var prior = find(token, "r_", true);
        db.update("update refresh_tokens set revoked_at=now() where id=?", prior.get("id"));
        revokeAccess(token);
    }

    @Transactional(readOnly = true)
    Account account(String authorization) {
        if (authorization == null || !authorization.startsWith("Bearer ")) throw StoreFailure.unauthorized();
        var session = find(authorization.substring(7), "a_", false);
        UUID user = (UUID) session.get("user_id");
        return new Account(user, Set.copyOf(db.queryForList("select role_code from user_roles where user_id=?", String.class, user)));
    }

    User profile(UUID id) {
        var users = db.query("select email,display_name from users where id=? and active",
            (rs, row) -> new User(id, rs.getString("email"), rs.getString("display_name"), List.of()), id);
        if (users.isEmpty()) throw StoreFailure.unauthorized();
        User user = users.getFirst();
        return new User(id, user.email(), user.displayName(),
            db.queryForList("select role_code from user_roles where user_id=? order by role_code", String.class, id));
    }

    User updateProfile(UUID id, String name) {
        db.update("update users set display_name=? where id=? and active", StoreController.required(name,120), id);
        return profile(id);
    }

    private Tokens issue(UUID user) {
        byte[] bytes = new byte[32];
        random.nextBytes(bytes);
        String refresh = "r_" + Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        String access = accessFor(refresh);
        save(user, access, 900);
        save(user, refresh, 604800);
        return new Tokens(access, refresh, "Bearer", 900, profile(user));
    }

    private void save(UUID user, String token, int seconds) {
        db.update("insert into refresh_tokens(user_id,token_hash,expires_at) values (?,?,now()+make_interval(secs => ?))",
            user, hash(token), seconds);
    }

    private Map<String,Object> find(String token, String prefix, boolean lock) {
        if (token == null || !token.startsWith(prefix) || token.length() != 45) throw StoreFailure.unauthorized();
        var rows = db.queryForList("""
            select t.id,t.user_id from refresh_tokens t join users u on u.id=t.user_id
            where t.token_hash=? and t.revoked_at is null and t.expires_at>now() and u.active
            """ + (lock ? " for update of t" : ""), hash(token));
        if (rows.isEmpty()) throw StoreFailure.unauthorized();
        return rows.getFirst();
    }

    private static String email(Credentials input) {
        String email = StoreController.required(input.email(), 254).toLowerCase(Locale.ROOT);
        if (!email.matches("[^\\s@]+@[^\\s@]+\\.[^\\s@]+") || input.password() == null
            || input.password().getBytes(StandardCharsets.UTF_8).length > 72)
            throw StoreFailure.bad("กรุณาตรวจสอบอีเมลและรหัสผ่าน");
        return email;
    }

    private void revokeAccess(String refresh) {
        db.update("update refresh_tokens set revoked_at=now() where token_hash=?", hash(accessFor(refresh)));
    }

    private static String accessFor(String refresh) {
        return "a_" + digest("access:" + refresh);
    }

    private static String hash(String value) { return digest(value); }

    private static String digest(String value) {
        try {
            return Base64.getUrlEncoder().withoutPadding().encodeToString(
                MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException ex) { throw new IllegalStateException(ex); }
    }
}
