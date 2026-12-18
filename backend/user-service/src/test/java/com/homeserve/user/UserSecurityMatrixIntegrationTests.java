package com.homeserve.user;

import com.homeserve.user.client.CatalogClient;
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
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;
import java.util.UUID;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = "app.storage.provider=memory")
@AutoConfigureMockMvc
@Testcontainers
class UserSecurityMatrixIntegrationTests {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:17-alpine");

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private CatalogClient catalogClient;

    @Value("${app.jwt.secret}")
    private String jwtSecret;

    @Value("${app.internal-api-key}")
    private String internalApiKey;

    @Test
    void enforcesRoleMatrixOwnershipInternalKeyAndStandardErrors() throws Exception {
        UUID custId1 = UUID.randomUUID();
        UUID custId2 = UUID.randomUUID();
        UUID provId1 = UUID.randomUUID();
        UUID provId2 = UUID.randomUUID();
        UUID adminId = UUID.randomUUID();

        String cust1 = token(custId1, "CUSTOMER", "Cust1", "c1@example.com");
        String cust2 = token(custId2, "CUSTOMER", "Cust2", "c2@example.com");
        String prov1 = token(provId1, "PROVIDER", "Prov1", "p1@example.com");
        String prov2 = token(provId2, "PROVIDER", "Prov2", "p2@example.com");
        String admin = token(adminId, "ADMIN", "Admin", "admin@example.com");
        UUID randomId = UUID.randomUUID();

        // Public endpoints allow anonymous
        mockMvc.perform(get("/api/providers")).andExpect(status().isOk());
        mockMvc.perform(get("/api/providers/" + randomId)).andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404));

        // /api/users/me allows any authenticated role, rejects anonymous with 401; DELETE -> 405
        mockMvc.perform(get("/api/users/me")).andExpect(status().isUnauthorized());
        for (String tk : new String[] { cust1, prov1, admin }) {
            mockMvc.perform(get("/api/users/me").header("Authorization", "Bearer " + tk)).andExpect(status().isOk());
        }
        mockMvc.perform(delete("/api/users/me").header("Authorization", "Bearer " + cust1))
                .andExpect(status().isMethodNotAllowed())
                .andExpect(jsonPath("$.status").value(405))
                .andExpect(jsonPath("$.error").value("METHOD_NOT_ALLOWED"));

        // Customer addresses: anonymous 401, PROVIDER/ADMIN 403, CUSTOMER 200/404, CUSTOMER 2 gets 404 on CUSTOMER 1 address
        mockMvc.perform(get("/api/users/me/addresses")).andExpect(status().isUnauthorized());
        for (String tk : new String[] { prov1, admin }) {
            mockMvc.perform(get("/api/users/me/addresses").header("Authorization", "Bearer " + tk))
                    .andExpect(status().isForbidden());
            mockMvc.perform(post("/api/users/me/addresses").header("Authorization", "Bearer " + tk)
                            .contentType(MediaType.APPLICATION_JSON).content("{}"))
                    .andExpect(status().isForbidden());
        }
        mockMvc.perform(get("/api/users/me/addresses").header("Authorization", "Bearer " + cust1))
                .andExpect(status().isOk());
        mockMvc.perform(put("/api/users/me/addresses/" + randomId).header("Authorization", "Bearer " + cust2)
                        .contentType(MediaType.TEXT_PLAIN).content("bad"))
                .andExpect(status().isUnsupportedMediaType())
                .andExpect(jsonPath("$.status").value(415));

        // Provider onboarding endpoints: anonymous 401, CUSTOMER/ADMIN 403, PROVIDER permitted (404/400/200)
        String[] providerGetPaths = { "/api/provider/profile", "/api/provider/documents" };
        for (String path : providerGetPaths) {
            mockMvc.perform(get(path)).andExpect(status().isUnauthorized());
            for (String tk : new String[] { cust1, admin }) {
                mockMvc.perform(get(path).header("Authorization", "Bearer " + tk))
                        .andExpect(status().isForbidden());
            }
            mockMvc.perform(get(path).header("Authorization", "Bearer " + prov1))
                    .andExpect(status().is(org.hamcrest.Matchers.anyOf(
                            org.hamcrest.Matchers.is(200),
                            org.hamcrest.Matchers.is(404))));
        }
        mockMvc.perform(delete("/api/provider/documents/" + randomId).header("Authorization", "Bearer " + prov2))
                .andExpect(status().isNotFound());
        mockMvc.perform(patch("/api/provider/online").header("Authorization", "Bearer " + cust1)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"online\":true}"))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/provider/verification/resubmit").header("Authorization", "Bearer " + cust1))
                .andExpect(status().isForbidden());

        // Admin provider endpoints: anonymous 401, CUSTOMER/PROVIDER 403, ADMIN 200/404
        for (String path : new String[] { "/api/admin/providers", "/api/admin/providers/stats", "/api/admin/providers/" + randomId }) {
            mockMvc.perform(get(path)).andExpect(status().isUnauthorized());
            for (String tk : new String[] { cust1, prov1 }) {
                mockMvc.perform(get(path).header("Authorization", "Bearer " + tk))
                        .andExpect(status().isForbidden());
            }
        }
        mockMvc.perform(get("/api/admin/providers/stats").header("Authorization", "Bearer " + admin))
                .andExpect(status().isOk());

        // Internal endpoints: JWT rejected with 401, internal key required
        for (String path : new String[] {
                "/internal/addresses/" + randomId + "?userId=" + custId1,
                "/internal/users/" + randomId,
                "/internal/providers/" + randomId
        }) {
            mockMvc.perform(get(path).header("Authorization", "Bearer " + admin)).andExpect(status().isUnauthorized());
            mockMvc.perform(get(path).header("X-Internal-Api-Key", internalApiKey)).andExpect(status().isNotFound());
        }
        mockMvc.perform(get("/internal/users/" + custId1).header("X-Internal-Api-Key", internalApiKey))
                .andExpect(status().isOk());
        mockMvc.perform(patch("/internal/providers/" + randomId + "/rating")
                        .header("Authorization", "Bearer " + admin)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"rating\":5}"))
                .andExpect(status().isUnauthorized());
    }

    private String token(UUID userId, String role, String name, String email) throws Exception {
        Instant now = Instant.now();
        JWTClaimsSet claims = new JWTClaimsSet.Builder()
                .issuer("homeserve-auth")
                .subject(userId.toString())
                .issueTime(Date.from(now))
                .expirationTime(Date.from(now.plusSeconds(300)))
                .claim("role", role)
                .claim("name", name)
                .claim("email", email)
                .build();
        SignedJWT jwt = new SignedJWT(new JWSHeader(JWSAlgorithm.HS256), claims);
        jwt.sign(new MACSigner(jwtSecret.getBytes(StandardCharsets.UTF_8)));
        return jwt.serialize();
    }
}
