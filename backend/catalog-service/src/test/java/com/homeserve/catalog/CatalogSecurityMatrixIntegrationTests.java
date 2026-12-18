package com.homeserve.catalog;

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

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
class CatalogSecurityMatrixIntegrationTests {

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
        String cust = token("CUSTOMER");
        String prov = token("PROVIDER");
        String admin = token("ADMIN");
        UUID randomId = UUID.randomUUID();

        // Public catalog GET routes allow anonymous, CUSTOMER, PROVIDER, ADMIN
        for (String path : new String[] { "/api/catalog/categories", "/api/catalog/services" }) {
            mockMvc.perform(get(path)).andExpect(status().isOk());
            mockMvc.perform(get(path).header("Authorization", "Bearer " + cust)).andExpect(status().isOk());
            mockMvc.perform(get(path).header("Authorization", "Bearer " + prov)).andExpect(status().isOk());
            mockMvc.perform(get(path).header("Authorization", "Bearer " + admin)).andExpect(status().isOk());
        }
        mockMvc.perform(get("/api/catalog/services/" + randomId))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404));
        mockMvc.perform(get("/api/catalog/nonexistent/route"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404));

        // Admin catalog endpoints: anonymous 401, CUSTOMER/PROVIDER 403, ADMIN allowed
        for (String path : new String[] { "/api/admin/catalog/categories", "/api/admin/catalog/services" }) {
            mockMvc.perform(get(path)).andExpect(status().isUnauthorized());
            mockMvc.perform(get(path).header("Authorization", "Bearer " + cust)).andExpect(status().isForbidden());
            mockMvc.perform(get(path).header("Authorization", "Bearer " + prov)).andExpect(status().isForbidden());
            mockMvc.perform(get(path).header("Authorization", "Bearer " + admin)).andExpect(status().isOk());
        }
        for (String tk : new String[] { cust, prov }) {
            mockMvc.perform(post("/api/admin/catalog/categories")
                            .header("Authorization", "Bearer " + tk)
                            .contentType(MediaType.APPLICATION_JSON).content("{\"name\":\"Test\"}"))
                    .andExpect(status().isForbidden());
            mockMvc.perform(put("/api/admin/catalog/services/" + randomId)
                            .header("Authorization", "Bearer " + tk)
                            .contentType(MediaType.APPLICATION_JSON).content("{}"))
                    .andExpect(status().isForbidden());
            mockMvc.perform(delete("/api/admin/catalog/services/" + randomId)
                            .header("Authorization", "Bearer " + tk))
                    .andExpect(status().isForbidden());
        }

        // Standard 405 & 415 from catalog-service
        mockMvc.perform(delete("/api/admin/catalog/categories").header("Authorization", "Bearer " + admin))
                .andExpect(status().isMethodNotAllowed())
                .andExpect(jsonPath("$.status").value(405))
                .andExpect(jsonPath("$.error").value("METHOD_NOT_ALLOWED"));
        mockMvc.perform(post("/api/admin/catalog/categories").header("Authorization", "Bearer " + admin)
                        .contentType(MediaType.TEXT_PLAIN).content("bad"))
                .andExpect(status().isUnsupportedMediaType())
                .andExpect(jsonPath("$.status").value(415));

        // Internal catalog endpoints: anonymous/JWT 401, valid internal API key allowed
        mockMvc.perform(get("/internal/services/" + randomId)).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/internal/services/" + randomId).header("Authorization", "Bearer " + admin))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(get("/internal/services/" + randomId).header("X-Internal-Api-Key", internalApiKey))
                .andExpect(status().isNotFound());
        mockMvc.perform(get("/internal/services?ids=" + randomId).header("X-Internal-Api-Key", internalApiKey))
                .andExpect(status().isOk());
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
