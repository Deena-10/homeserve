package com.homeserve.auth;

import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.JWSHeader;
import com.nimbusds.jose.crypto.MACSigner;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.SignedJWT;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;
import java.util.UUID;

import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
class AuthSecurityMatrixIntegrationTests {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:17-alpine");

    @Autowired
    private MockMvc mockMvc;

    @Value("${app.jwt.secret}")
    private String jwtSecret;

    @Value("${app.internal-api-key}")
    private String internalApiKey;

    @Test
    void enforcesRoleMatrixInternalKeyAndStandardErrors() throws Exception {
        String customerToken = token(UUID.randomUUID(), "CUSTOMER");
        String providerToken = token(UUID.randomUUID(), "PROVIDER");
        String adminToken = token(UUID.randomUUID(), "ADMIN");
        UUID targetId = UUID.randomUUID();

        // Public endpoints allow anonymous access (bad body yields 400, unsupported media yields 415)
        mockMvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("VALIDATION_ERROR"));
        mockMvc.perform(post("/api/auth/login").contentType(MediaType.TEXT_PLAIN).content("raw"))
                .andExpect(status().isUnsupportedMediaType())
                .andExpect(jsonPath("$.status").value(415))
                .andExpect(jsonPath("$.error").value("UNSUPPORTED_MEDIA_TYPE"));
        mockMvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isBadRequest());
        mockMvc.perform(post("/api/auth/refresh").contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isBadRequest());

        // Authenticated endpoints reject anonymous with 401 and permit CUSTOMER/PROVIDER/ADMIN (validates payload -> 400, not 401/403)
        for (String path : new String[] { "/api/auth/logout", "/api/auth/change-password" }) {
            mockMvc.perform(post(path).contentType(MediaType.APPLICATION_JSON).content("{}"))
                    .andExpect(status().isUnauthorized());
            for (String tk : new String[] { customerToken, providerToken, adminToken }) {
                mockMvc.perform(post(path)
                                .header("Authorization", "Bearer " + tk)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("{}"))
                        .andExpect(status().isBadRequest());
            }
        }

        // Method not allowed returns standard JSON 405
        mockMvc.perform(delete("/api/admin/auth/users")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isMethodNotAllowed())
                .andExpect(jsonPath("$.status").value(405))
                .andExpect(jsonPath("$.error").value("METHOD_NOT_ALLOWED"));

        // Admin endpoints: anonymous 401, CUSTOMER/PROVIDER 403, ADMIN permitted
        mockMvc.perform(get("/api/admin/auth/users")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/admin/auth/stats")).andExpect(status().isUnauthorized());
        mockMvc.perform(patch("/api/admin/auth/users/" + targetId + "/status")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"BLOCKED\"}"))
                .andExpect(status().isUnauthorized());

        for (String tk : new String[] { customerToken, providerToken }) {
            mockMvc.perform(get("/api/admin/auth/users").header("Authorization", "Bearer " + tk))
                    .andExpect(status().isForbidden());
            mockMvc.perform(get("/api/admin/auth/stats").header("Authorization", "Bearer " + tk))
                    .andExpect(status().isForbidden());
            mockMvc.perform(patch("/api/admin/auth/users/" + targetId + "/status")
                            .header("Authorization", "Bearer " + tk)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"status\":\"BLOCKED\"}"))
                    .andExpect(status().isForbidden());
        }

        mockMvc.perform(get("/api/admin/auth/users").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/admin/auth/stats").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk());
        mockMvc.perform(patch("/api/admin/auth/users/" + targetId + "/status")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"BLOCKED\"}"))
                .andExpect(status().is(not(401)))
                .andExpect(status().is(not(403)));

        // Internal endpoint: anonymous/JWT 401, valid internal API key allowed (404 for unknown user)
        mockMvc.perform(get("/internal/users/" + targetId)).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/internal/users/" + targetId).header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(get("/internal/users/" + targetId).header("X-Internal-Api-Key", internalApiKey))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404));
    }

    private String token(UUID userId, String role) throws Exception {
        Instant now = Instant.now();
        JWTClaimsSet claims = new JWTClaimsSet.Builder()
                .issuer("homeserve-auth")
                .subject(userId.toString())
                .issueTime(Date.from(now))
                .expirationTime(Date.from(now.plusSeconds(300)))
                .claim("role", role)
                .build();
        SignedJWT jwt = new SignedJWT(new JWSHeader(JWSAlgorithm.HS256), claims);
        jwt.sign(new MACSigner(jwtSecret.getBytes(StandardCharsets.UTF_8)));
        return jwt.serialize();
    }
}
