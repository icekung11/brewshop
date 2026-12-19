package com.brewspace.store;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.nio.charset.StandardCharsets;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.Signature;
import java.security.interfaces.RSAPrivateKey;
import java.security.interfaces.RSAPublicKey;
import java.time.Instant;
import java.util.Base64;
import java.util.Map;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.*;

class GoogleAuthTest {
    private final ObjectMapper json = new ObjectMapper();

    @Test
    void verifiesRealRs256GoogleIdTokenAndRejectsInvalidTokens() throws Exception {
        KeyPairGenerator kpg = KeyPairGenerator.getInstance("RSA");
        kpg.initialize(2048);
        KeyPair kp = kpg.generateKeyPair();
        RSAPublicKey pub = (RSAPublicKey) kp.getPublic();
        RSAPrivateKey priv = (RSAPrivateKey) kp.getPrivate();

        String clientId = "123456789-brewspace.apps.googleusercontent.com";
        GoogleAuthVerifier verifier = new GoogleAuthVerifier(
                clientId, json, kid -> "key-1".equals(kid) ? pub : null);

        assertThat(verifier.config().enabled()).isTrue();
        assertThat(verifier.config().clientId()).isEqualTo(clientId);
        assertThatThrownBy(() -> verifier.verify(new GoogleAuthVerifier.Input("")))
                .isInstanceOf(StoreFailure.class);

        String validJwt = signJwt(priv, "key-1", Map.of(
                "iss", "https://accounts.google.com",
                "aud", clientId,
                "sub", "google-sub-999",
                "email", "Pim.Coffee@gmail.com",
                "email_verified", true,
                "name", "พิมพ์ กาแฟ",
                "exp", Instant.now().plusSeconds(300).getEpochSecond()
        ));

        GoogleAuthVerifier.Identity identity = verifier.verify(new GoogleAuthVerifier.Input(validJwt));
        assertThat(identity.sub()).isEqualTo("google-sub-999");
        assertThat(identity.email()).isEqualTo("pim.coffee@gmail.com");
        assertThat(identity.displayName()).isEqualTo("พิมพ์ กาแฟ");

        // Expired token rejected
        String expiredJwt = signJwt(priv, "key-1", Map.of(
                "iss", "https://accounts.google.com",
                "aud", clientId,
                "sub", "google-sub-999",
                "email", "pim.coffee@gmail.com",
                "email_verified", true,
                "exp", Instant.now().minusSeconds(10).getEpochSecond()
        ));
        assertThatThrownBy(() -> verifier.verify(new GoogleAuthVerifier.Input(expiredJwt)))
                .isInstanceOf(StoreFailure.class);

        // Wrong audience rejected
        String wrongAudJwt = signJwt(priv, "key-1", Map.of(
                "iss", "https://accounts.google.com",
                "aud", "other-app.apps.googleusercontent.com",
                "sub", "google-sub-999",
                "email", "pim.coffee@gmail.com",
                "email_verified", true,
                "exp", Instant.now().plusSeconds(300).getEpochSecond()
        ));
        assertThatThrownBy(() -> verifier.verify(new GoogleAuthVerifier.Input(wrongAudJwt)))
                .isInstanceOf(StoreFailure.class);
    }

    @Test
    void rejectsWhenClientIdIsNotConfigured() {
        GoogleAuthVerifier unconfigured = new GoogleAuthVerifier("", json, kid -> null);
        assertThat(unconfigured.config().enabled()).isFalse();
        assertThatThrownBy(() -> unconfigured.verify(new GoogleAuthVerifier.Input("a.b.c")))
                .isInstanceOf(StoreFailure.class);
    }

    private String signJwt(RSAPrivateKey key, String kid, Map<String, Object> claims) throws Exception {
        Base64.Encoder enc = Base64.getUrlEncoder().withoutPadding();
        String header = enc.encodeToString(json.writeValueAsBytes(Map.of("alg", "RS256", "typ", "JWT", "kid", kid)));
        String payload = enc.encodeToString(json.writeValueAsBytes(claims));
        String signingInput = header + "." + payload;
        Signature sig = Signature.getInstance("SHA256withRSA");
        sig.initSign(key);
        sig.update(signingInput.getBytes(StandardCharsets.UTF_8));
        return signingInput + "." + enc.encodeToString(sig.sign());
    }
}
