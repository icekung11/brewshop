package com.brewspace.store;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.math.BigInteger;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.KeyFactory;
import java.security.Signature;
import java.security.interfaces.RSAPublicKey;
import java.security.spec.RSAPublicKeySpec;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.Function;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Component
class GoogleAuthVerifier {
    private static final URI GOOGLE_JWKS_URI = URI.create("https://www.googleapis.com/oauth2/v3/certs");
    private static final Set<String> VALID_ISSUERS = Set.of("https://accounts.google.com", "accounts.google.com");

    record Config(boolean enabled, String clientId) {}
    record Input(String credential) {}
    record Identity(String sub, String email, String displayName) {}

    private final String clientId;
    private final ObjectMapper json;
    private final Function<String, RSAPublicKey> keyResolver;
    private final Map<String, RSAPublicKey> keyCache = new ConcurrentHashMap<>();
    private volatile Instant cacheExpiry = Instant.EPOCH;

    @Autowired
    GoogleAuthVerifier(
            @Value("${brewspace.google.client-id:}") String clientId,
            ObjectMapper json) {
        this.clientId = clientId == null ? "" : clientId.strip();
        this.json = json;
        this.keyResolver = this::resolveGoogleKey;
    }

    GoogleAuthVerifier(
            String clientId,
            ObjectMapper json,
            Function<String, RSAPublicKey> keyResolver) {
        this.clientId = clientId == null ? "" : clientId.strip();
        this.json = json;
        this.keyResolver = keyResolver;
    }

    Config config() {
        return new Config(!clientId.isEmpty(), clientId);
    }

    Identity verify(Input input) {
        if (clientId.isEmpty()) {
            throw StoreFailure.bad("ยังไม่ได้ตั้งค่า Google OAuth Client ID (BREWSPACE_GOOGLE_CLIENT_ID)");
        }
        if (input == null || input.credential() == null || input.credential().isBlank()) {
            throw StoreFailure.bad("ไม่พบ Google ID Token สำหรับยืนยันตัวตน");
        }
        return verifyJwtCredential(input.credential().strip());
    }

    private Identity verifyJwtCredential(String jwt) {
        String[] parts = jwt.split("\\.");
        if (parts.length != 3) throw StoreFailure.unauthorized();

        try {
            JsonNode header = json.readTree(Base64.getUrlDecoder().decode(parts[0]));
            if (!"RS256".equals(header.path("alg").asText())) throw StoreFailure.unauthorized();
            String kid = header.path("kid").asText("");
            if (kid.isBlank()) throw StoreFailure.unauthorized();

            RSAPublicKey publicKey = keyResolver.apply(kid);
            if (publicKey == null) throw StoreFailure.unauthorized();

            Signature verifier = Signature.getInstance("SHA256withRSA");
            verifier.initVerify(publicKey);
            verifier.update((parts[0] + "." + parts[1]).getBytes(StandardCharsets.UTF_8));
            byte[] signatureBytes = Base64.getUrlDecoder().decode(parts[2]);
            if (!verifier.verify(signatureBytes)) throw StoreFailure.unauthorized();

            JsonNode claims = json.readTree(Base64.getUrlDecoder().decode(parts[1]));
            String iss = claims.path("iss").asText("");
            if (!VALID_ISSUERS.contains(iss)) throw StoreFailure.unauthorized();

            if (!audienceMatches(claims.get("aud"))) throw StoreFailure.unauthorized();

            long exp = claims.path("exp").asLong(0L);
            if (exp <= Instant.now().getEpochSecond()) throw StoreFailure.unauthorized();

            JsonNode verifiedNode = claims.get("email_verified");
            boolean emailVerified = verifiedNode != null
                    && (verifiedNode.asBoolean(false) || "true".equalsIgnoreCase(verifiedNode.asText()));
            if (!emailVerified) throw StoreFailure.bad("บัญชี Google นี้ยังไม่ได้ยืนยันอีเมล");

            String sub = claims.path("sub").asText("").strip();
            String email = normalizeEmail(claims.path("email").asText(""));
            if (sub.isEmpty()) throw StoreFailure.unauthorized();

            String name = normalizeDisplayName(claims.path("name").asText(""), email);
            return new Identity(sub, email, name);
        } catch (StoreFailure ex) {
            throw ex;
        } catch (Exception ex) {
            throw StoreFailure.unauthorized();
        }
    }

    private boolean audienceMatches(JsonNode audNode) {
        if (audNode == null) return false;
        if (audNode.isTextual()) return clientId.equals(audNode.asText());
        if (audNode.isArray()) {
            for (JsonNode item : audNode) {
                if (clientId.equals(item.asText())) return true;
            }
        }
        return false;
    }

    private static String normalizeEmail(String raw) {
        String email = StoreController.required(raw, 254).toLowerCase(Locale.ROOT);
        if (!email.matches("[^\\s@]+@[^\\s@]+\\.[^\\s@]+")) {
            throw StoreFailure.bad("กรุณาตรวจสอบรูปแบบอีเมล Google");
        }
        return email;
    }

    private static String normalizeDisplayName(String rawName, String fallbackEmail) {
        String candidate = rawName == null ? "" : rawName.strip();
        if (candidate.isEmpty()) {
            int at = fallbackEmail.indexOf('@');
            candidate = at > 0 ? fallbackEmail.substring(0, at) : fallbackEmail;
        }
        if (candidate.length() > 120) {
            candidate = candidate.substring(0, 120);
        }
        return candidate;
    }

    private RSAPublicKey resolveGoogleKey(String kid) {
        if (Instant.now().isBefore(cacheExpiry)) {
            RSAPublicKey cached = keyCache.get(kid);
            if (cached != null) return cached;
        }
        refreshJwks();
        return keyCache.get(kid);
    }

    private synchronized void refreshJwks() {
        try {
            HttpClient client = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();
            HttpRequest req = HttpRequest.newBuilder(GOOGLE_JWKS_URI)
                    .timeout(Duration.ofSeconds(5))
                    .GET()
                    .build();
            HttpResponse<String> res = client.send(req, HttpResponse.BodyHandlers.ofString());
            if (res.statusCode() != 200) return;

            JsonNode root = json.readTree(res.body());
            JsonNode keys = root.path("keys");
            if (!keys.isArray()) return;

            KeyFactory kf = KeyFactory.getInstance("RSA");
            keyCache.clear();
            for (JsonNode key : keys) {
                if (!"RSA".equals(key.path("kty").asText())) continue;
                String kid = key.path("kid").asText("");
                String nStr = key.path("n").asText("");
                String eStr = key.path("e").asText("");
                if (kid.isEmpty() || nStr.isEmpty() || eStr.isEmpty()) continue;
                BigInteger modulus = new BigInteger(1, Base64.getUrlDecoder().decode(nStr));
                BigInteger exponent = new BigInteger(1, Base64.getUrlDecoder().decode(eStr));
                RSAPublicKey pub = (RSAPublicKey) kf.generatePublic(new RSAPublicKeySpec(modulus, exponent));
                keyCache.put(kid, pub);
            }
            cacheExpiry = Instant.now().plus(Duration.ofHours(1));
        } catch (Exception ignored) {
            // Leave cache unchanged so invalid/unreachable JWKS fails closed (401).
        }
    }
}
