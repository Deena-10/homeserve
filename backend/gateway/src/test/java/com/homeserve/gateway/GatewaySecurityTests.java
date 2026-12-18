package com.homeserve.gateway;

import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.JWSHeader;
import com.nimbusds.jose.crypto.MACSigner;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.SignedJWT;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.reactive.server.WebTestClient;

import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicReference;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class GatewaySecurityTests {

    private static final HttpServer STUB_SERVER;
    private static final AtomicReference<Map<String, String>> LAST_HEADERS = new AtomicReference<>(Map.of());
    private static final AtomicReference<String> LAST_PATH = new AtomicReference<>("");

    static {
        try {
            STUB_SERVER = HttpServer.create(new InetSocketAddress(0), 0);
            STUB_SERVER.createContext("/", exchange -> {
                Map<String, String> captured = new ConcurrentHashMap<>();
                exchange.getRequestHeaders().forEach((k, v) -> {
                    if (!v.isEmpty()) {
                        captured.put(k.toLowerCase(), v.get(0));
                    }
                });
                LAST_HEADERS.set(captured);
                LAST_PATH.set(exchange.getRequestURI().getPath());
                byte[] body = "{\"ok\":true}".getBytes(StandardCharsets.UTF_8);
                exchange.getResponseHeaders().add("Content-Type", "application/json");
                exchange.sendResponseHeaders(200, body.length);
                try (OutputStream os = exchange.getResponseBody()) {
                    os.write(body);
                }
            });
            STUB_SERVER.start();
        } catch (IOException ex) {
            throw new IllegalStateException("Failed to start stub upstream server", ex);
        }
    }

    @AfterAll
    static void stopStubServer() {
        STUB_SERVER.stop(0);
    }

    @DynamicPropertySource
    static void overrideUpstreamUrls(DynamicPropertyRegistry registry) {
        String baseUrl = "http://localhost:" + STUB_SERVER.getAddress().getPort();
        registry.add("gateway.services.auth-url", () -> baseUrl);
        registry.add("gateway.services.user-url", () -> baseUrl);
        registry.add("gateway.services.catalog-url", () -> baseUrl);
        registry.add("gateway.services.booking-url", () -> baseUrl);
    }

    @Autowired
    private WebTestClient webTestClient;

    @Value("${app.jwt.secret}")
    private String jwtSecret;

    @BeforeEach
    void resetCapturedHeaders() {
        LAST_HEADERS.set(Map.of());
        LAST_PATH.set("");
    }

    @Test
    void unauthenticatedProtectedRouteReturnsJson401() {
        webTestClient.post()
                .uri("/api/auth/logout")
                .exchange()
                .expectStatus().isUnauthorized()
                .expectBody()
                .jsonPath("$.status").isEqualTo(401)
                .jsonPath("$.error").isEqualTo("UNAUTHORIZED")
                .jsonPath("$.path").isEqualTo("/api/auth/logout");
    }

    @Test
    void customerTokenOnAdminRouteReturnsJson403() throws Exception {
        String customerToken = signToken(UUID.randomUUID().toString(), "CUSTOMER", "homeserve-auth", jwtSecret);

        webTestClient.get()
                .uri("/api/admin/auth/users")
                .header("Authorization", "Bearer " + customerToken)
                .exchange()
                .expectStatus().isForbidden()
                .expectBody()
                .jsonPath("$.status").isEqualTo(403)
                .jsonPath("$.error").isEqualTo("FORBIDDEN");
    }

    @Test
    void forgedHeadersAreStrippedAndReplacedWithValidatedJwtAndAuthorizationIsForwarded() throws Exception {
        String userId = UUID.randomUUID().toString();
        String customerToken = signToken(userId, "CUSTOMER", "homeserve-auth", jwtSecret);

        webTestClient.post()
                .uri("/api/auth/logout")
                .header("Authorization", "Bearer " + customerToken)
                .header("X-User-Id", "forged-user-id")
                .header("X-User-Role", "ADMIN")
                .exchange()
                .expectStatus().isOk();

        assertThat(LAST_PATH.get()).isEqualTo("/api/auth/logout");
        assertThat(LAST_HEADERS.get().get("authorization")).isEqualTo("Bearer " + customerToken);
        assertThat(LAST_HEADERS.get().get("x-user-id")).isEqualTo(userId);
        assertThat(LAST_HEADERS.get().get("x-user-role")).isEqualTo("CUSTOMER");
    }

    @Test
    void publicRouteStripsForgedHeadersWithoutToken() {
        webTestClient.post()
                .uri("/api/auth/login")
                .header("X-User-Id", "forged-user-id")
                .header("X-User-Role", "ADMIN")
                .header("X-Forwarded-For", "198.51.100.77, 203.0.113.9")
                .exchange()
                .expectStatus().isOk();

        assertThat(LAST_PATH.get()).isEqualTo("/api/auth/login");
        assertThat(LAST_HEADERS.get()).doesNotContainKey("x-user-id");
        assertThat(LAST_HEADERS.get()).doesNotContainKey("x-user-role");
        assertThat(LAST_HEADERS.get().get("x-forwarded-for"))
                .isNotNull()
                .doesNotContain("198.51.100.77")
                .doesNotContain("203.0.113.9");
    }

    @Test
    void wrongIssuerTokenIsRejectedWith401() throws Exception {
        String wrongIssuerToken = signToken(UUID.randomUUID().toString(), "ADMIN", "evil-issuer", jwtSecret);

        webTestClient.get()
                .uri("/api/admin/auth/users")
                .header("Authorization", "Bearer " + wrongIssuerToken)
                .exchange()
                .expectStatus().isUnauthorized();
    }

    @Test
    void corsPreflightOnAuthLoginWorksWithSecurityEnabled() {
        webTestClient.options()
                .uri("/api/auth/login")
                .header("Origin", "http://localhost:5173")
                .header("Access-Control-Request-Method", "POST")
                .exchange()
                .expectStatus().isOk()
                .expectHeader().valueEquals("Access-Control-Allow-Origin", "http://localhost:5173");
    }

    @Test
    void internalPathIsNeverRoutedEvenForAdmin() throws Exception {
        String adminToken = signToken(UUID.randomUUID().toString(), "ADMIN", "homeserve-auth", jwtSecret);

        webTestClient.get()
                .uri("/internal/providers/123")
                .header("Authorization", "Bearer " + adminToken)
                .exchange()
                .expectStatus().isNotFound();
    }

    @Test
    void providerVerificationResubmitRouteRequiresAuthAndRelaysProviderClaims() throws Exception {
        webTestClient.post()
                .uri("/api/provider/verification/resubmit")
                .exchange()
                .expectStatus().isUnauthorized();

        String userId = UUID.randomUUID().toString();
        String providerToken = signToken(userId, "PROVIDER", "homeserve-auth", jwtSecret);
        webTestClient.post()
                .uri("/api/provider/verification/resubmit")
                .header("Authorization", "Bearer " + providerToken)
                .exchange()
                .expectStatus().isOk();
        assertThat(LAST_PATH.get()).isEqualTo("/api/provider/verification/resubmit");
        assertThat(LAST_HEADERS.get().get("x-user-role")).isEqualTo("PROVIDER");
    }

    @Test
    void providerReviewsRouteRequiresAuthAndRelaysToBookingService() throws Exception {
        webTestClient.get()
                .uri("/api/provider/reviews")
                .exchange()
                .expectStatus().isUnauthorized();

        String providerToken = signToken(UUID.randomUUID().toString(), "PROVIDER", "homeserve-auth", jwtSecret);
        webTestClient.get()
                .uri("/api/provider/reviews")
                .header("Authorization", "Bearer " + providerToken)
                .exchange()
                .expectStatus().isOk();
        assertThat(LAST_PATH.get()).isEqualTo("/api/provider/reviews");
    }

    private String signToken(String subject, String role, String issuer, String secret) throws Exception {
        Instant now = Instant.now();
        JWTClaimsSet claims = new JWTClaimsSet.Builder()
                .issuer(issuer)
                .subject(subject)
                .issueTime(Date.from(now))
                .expirationTime(Date.from(now.plusSeconds(900)))
                .claim("role", role)
                .claim("email", "user@example.com")
                .claim("name", "Test User")
                .build();
        SignedJWT jwt = new SignedJWT(new JWSHeader(JWSAlgorithm.HS256), claims);
        jwt.sign(new MACSigner(secret.getBytes(StandardCharsets.UTF_8)));
        return jwt.serialize();
    }
}
