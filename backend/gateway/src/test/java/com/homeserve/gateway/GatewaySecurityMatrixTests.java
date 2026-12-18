package com.homeserve.gateway;

import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.JWSHeader;
import com.nimbusds.jose.crypto.MACSigner;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.SignedJWT;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.reactive.server.WebTestClient;

import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;
import java.util.List;
import java.util.UUID;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class GatewaySecurityMatrixTests {

    private static final HttpServer STUB_SERVER;

    static {
        try {
            STUB_SERVER = HttpServer.create(new InetSocketAddress(0), 0);
            STUB_SERVER.createContext("/", exchange -> {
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

    @Test
    void checksAllRouteGroupsAcrossRolesAndStandardGatewayErrors() throws Exception {
        String customerToken = token("CUSTOMER");
        String providerToken = token("PROVIDER");
        String adminToken = token("ADMIN");

        // Public endpoints allow anonymous and authenticated callers
        for (String uri : List.of("/actuator/health", "/api/catalog/categories", "/api/providers")) {
            webTestClient.get().uri(uri).exchange().expectStatus().isOk();
            webTestClient.get().uri(uri).header("Authorization", "Bearer " + customerToken).exchange().expectStatus().isOk();
        }
        for (String uri : List.of("/api/auth/register", "/api/auth/login", "/api/auth/refresh")) {
            webTestClient.post().uri(uri).contentType(MediaType.APPLICATION_JSON).bodyValue("{}")
                    .exchange().expectStatus().isOk();
        }

        // Protected routes reject anonymous with JSON 401 and forward authenticated callers
        for (String uri : List.of(
                "/api/users/me",
                "/api/provider/profile",
                "/api/provider/earnings",
                "/api/bookings/my")) {
            webTestClient.get().uri(uri).exchange()
                    .expectStatus().isUnauthorized()
                    .expectBody().jsonPath("$.error").isEqualTo("UNAUTHORIZED");
            webTestClient.get().uri(uri).header("Authorization", "Bearer " + customerToken).exchange().expectStatus().isOk();
        }
        webTestClient.post().uri("/api/auth/change-password").exchange()
                .expectStatus().isUnauthorized();
        webTestClient.post().uri("/api/auth/change-password")
                .header("Authorization", "Bearer " + customerToken)
                .contentType(MediaType.APPLICATION_JSON).bodyValue("{}")
                .exchange().expectStatus().isOk();

        // Admin routes reject anonymous (401) and non-admin (403)
        for (String uri : List.of(
                "/api/admin/auth/users",
                "/api/admin/auth/stats",
                "/api/admin/providers",
                "/api/admin/providers/stats",
                "/api/admin/catalog/categories",
                "/api/admin/bookings",
                "/api/admin/stats/bookings")) {
            webTestClient.get().uri(uri).exchange()
                    .expectStatus().isUnauthorized()
                    .expectBody().jsonPath("$.error").isEqualTo("UNAUTHORIZED");
            webTestClient.get().uri(uri).header("Authorization", "Bearer " + customerToken).exchange()
                    .expectStatus().isForbidden()
                    .expectBody().jsonPath("$.error").isEqualTo("FORBIDDEN");
            webTestClient.get().uri(uri).header("Authorization", "Bearer " + providerToken).exchange()
                    .expectStatus().isForbidden()
                    .expectBody().jsonPath("$.error").isEqualTo("FORBIDDEN");
            webTestClient.get().uri(uri).header("Authorization", "Bearer " + adminToken).exchange()
                    .expectStatus().isOk();
        }

        // /internal/** is never routed: anonymous 401, authenticated 404 standard ErrorResponse
        webTestClient.get().uri("/internal/users/" + UUID.randomUUID()).exchange()
                .expectStatus().isUnauthorized();
        webTestClient.get().uri("/internal/users/" + UUID.randomUUID())
                .header("Authorization", "Bearer " + adminToken).exchange()
                .expectStatus().isNotFound()
                .expectBody()
                .jsonPath("$.status").isEqualTo(404)
                .jsonPath("$.error").isEqualTo("NOT_FOUND");

        // Unmapped route and disallowed method at gateway return standard ErrorResponse JSON
        webTestClient.get().uri("/api/does-not-exist")
                .header("Authorization", "Bearer " + adminToken).exchange()
                .expectStatus().isNotFound()
                .expectBody()
                .jsonPath("$.status").isEqualTo(404)
                .jsonPath("$.error").isEqualTo("NOT_FOUND");

        webTestClient.delete().uri("/actuator/health")
                .header("Authorization", "Bearer " + adminToken).exchange()
                .expectStatus().isEqualTo(405)
                .expectBody()
                .jsonPath("$.status").isEqualTo(405)
                .jsonPath("$.error").isEqualTo("METHOD_NOT_ALLOWED");

        // 401/403 security responses and 200 routed responses include CORS headers without duplicates
        webTestClient.get().uri("/api/users/me")
                .header("Origin", "http://localhost:5173")
                .header("Authorization", "Bearer invalid-token")
                .exchange()
                .expectStatus().isUnauthorized()
                .expectHeader().valueEquals("Access-Control-Allow-Origin", "http://localhost:5173");

        webTestClient.get().uri("/api/users/me")
                .header("Origin", "http://localhost:5173")
                .header("Authorization", "Bearer " + customerToken)
                .exchange()
                .expectStatus().isOk()
                .expectHeader().valueEquals("Access-Control-Allow-Origin", "http://localhost:5173");
    }

    private String token(String role) throws Exception {
        Instant now = Instant.now();
        JWTClaimsSet claims = new JWTClaimsSet.Builder()
                .issuer("homeserve-auth")
                .subject(UUID.randomUUID().toString())
                .issueTime(Date.from(now))
                .expirationTime(Date.from(now.plusSeconds(300)))
                .claim("role", role)
                .build();
        SignedJWT jwt = new SignedJWT(new JWSHeader(JWSAlgorithm.HS256), claims);
        jwt.sign(new MACSigner(jwtSecret.getBytes(StandardCharsets.UTF_8)));
        return jwt.serialize();
    }
}
