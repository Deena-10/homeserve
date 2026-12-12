package com.homeserve.auth.service;

import com.homeserve.auth.config.JwtProperties;
import com.homeserve.auth.entity.AccountStatus;
import com.homeserve.auth.entity.AuthUser;
import com.homeserve.auth.entity.Role;
import com.nimbusds.jose.jwk.source.ImmutableSecret;
import org.junit.jupiter.api.Test;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.security.oauth2.jwt.JwtValidators;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;

import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class JwtServiceTest {

    private static final String SECRET = "test-jwt-secret-must-be-at-least-32-bytes-long";

    private JwtService createJwtService() {
        SecretKey key = new SecretKeySpec(SECRET.getBytes(StandardCharsets.UTF_8), "HmacSHA256");
        JwtProperties properties = new JwtProperties(SECRET, "homeserve-auth", 15, 7);
        return new JwtService(new NimbusJwtEncoder(new ImmutableSecret<>(key)), properties);
    }

    private JwtDecoder createDecoder(String secret, String expectedIssuer) {
        SecretKey key = new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256");
        NimbusJwtDecoder decoder = NimbusJwtDecoder.withSecretKey(key)
                .macAlgorithm(MacAlgorithm.HS256)
                .build();
        decoder.setJwtValidator(JwtValidators.createDefaultWithIssuer(expectedIssuer));
        return decoder;
    }

    @Test
    void generatesValidHs256TokenWithRequiredClaims() {
        JwtService jwtService = createJwtService();
        AuthUser user = new AuthUser();
        UUID userId = UUID.randomUUID();
        user.setId(userId);
        user.setName("Test Customer");
        user.setEmail("customer@example.com");
        user.setRole(Role.CUSTOMER);
        user.setStatus(AccountStatus.ACTIVE);

        String token = jwtService.generateAccessToken(user);
        Jwt decoded = createDecoder(SECRET, "homeserve-auth").decode(token);

        assertThat(decoded.getSubject()).isEqualTo(userId.toString());
        assertThat(decoded.getClaimAsString("iss")).isEqualTo("homeserve-auth");
        assertThat(decoded.getClaimAsString("role")).isEqualTo("CUSTOMER");
        assertThat(decoded.getClaimAsString("email")).isEqualTo("customer@example.com");
        assertThat(decoded.getClaimAsString("name")).isEqualTo("Test Customer");
        assertThat(decoded.getIssuedAt()).isNotNull();
        assertThat(decoded.getExpiresAt()).isAfter(decoded.getIssuedAt());
    }

    @Test
    void rejectsTamperedTokenAndWrongIssuer() {
        JwtService jwtService = createJwtService();
        AuthUser user = new AuthUser();
        user.setId(UUID.randomUUID());
        user.setName("Test");
        user.setEmail("t@example.com");
        user.setRole(Role.PROVIDER);

        String token = jwtService.generateAccessToken(user);
        String tampered = token.substring(0, token.length() - 2) + "xx";

        JwtDecoder validDecoder = createDecoder(SECRET, "homeserve-auth");
        assertThatThrownBy(() -> validDecoder.decode(tampered))
                .isInstanceOf(JwtException.class);

        JwtDecoder wrongIssuerDecoder = createDecoder(SECRET, "wrong-issuer");
        assertThatThrownBy(() -> wrongIssuerDecoder.decode(token))
                .isInstanceOf(JwtException.class);
    }

    @Test
    void hashesRefreshTokensDeterministicallyWithoutExposingRawValue() {
        JwtService jwtService = createJwtService();
        String raw = jwtService.generateRawRefreshToken();

        String hash1 = jwtService.hashToken(raw);
        String hash2 = jwtService.hashToken(raw);

        assertThat(raw).hasSizeGreaterThanOrEqualTo(40);
        assertThat(hash1).hasSize(64).isEqualTo(hash2).isNotEqualTo(raw);
    }
}
