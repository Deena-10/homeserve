package com.homeserve.user;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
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
import org.springframework.test.web.servlet.MvcResult;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = "app.storage.provider=memory")
@AutoConfigureMockMvc
@Testcontainers
class UserProfileAndAddressIntegrationTests {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:17-alpine");

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Value("${app.jwt.secret}")
    private String jwtSecret;

    @Value("${app.internal-api-key}")
    private String internalApiKey;

    private String issueToken(UUID userId, String role, String name, String email) throws Exception {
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

    @Test
    void lazyProfileCreationIsIdempotentEvenUnderConcurrency() throws Exception {
        UUID userId = UUID.randomUUID();
        String token = issueToken(userId, "CUSTOMER", "Priya Raman", "priya@example.com");

        CountDownLatch ready = new CountDownLatch(2);
        CountDownLatch start = new CountDownLatch(1);
        try (var executor = Executors.newFixedThreadPool(2)) {
            Future<MvcResult> first = executor.submit(() -> {
                ready.countDown();
                start.await();
                return mockMvc.perform(get("/api/users/me")
                                .header("Authorization", "Bearer " + token))
                        .andReturn();
            });
            Future<MvcResult> second = executor.submit(() -> {
                ready.countDown();
                start.await();
                return mockMvc.perform(get("/api/users/me")
                                .header("Authorization", "Bearer " + token))
                        .andReturn();
            });
            ready.await();
            start.countDown();

            assertThat(first.get().getResponse().getStatus()).isEqualTo(200);
            assertThat(second.get().getResponse().getStatus()).isEqualTo(200);
        }

        mockMvc.perform(get("/api/users/me")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(userId.toString()))
                .andExpect(jsonPath("$.name").value("Priya Raman"))
                .andExpect(jsonPath("$.email").value("priya@example.com"));
    }

    @Test
    void updateProfileValidatesPhoneAndName() throws Exception {
        UUID userId = UUID.randomUUID();
        String token = issueToken(userId, "PROVIDER", "Karthik", "karthik@example.com");

        mockMvc.perform(put("/api/users/me")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name": "Karthik Subramanian",
                                  "phone": "+919876543210",
                                  "photoUrl": "https://cdn.example.com/avatar.png"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Karthik Subramanian"))
                .andExpect(jsonPath("$.phone").value("+919876543210"))
                .andExpect(jsonPath("$.photoUrl").value("https://cdn.example.com/avatar.png"));

        mockMvc.perform(put("/api/users/me")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name": "K",
                                  "phone": "12345"
                                }
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.fieldErrors.length()").value(2));
    }

    @Test
    void addressCrudDefaultHandlingOwnershipAndInternalLookupWork() throws Exception {
        UUID customerA = UUID.randomUUID();
        UUID customerB = UUID.randomUUID();
        String tokenA = issueToken(customerA, "CUSTOMER", "Arjun", "arjun@example.com");
        String tokenB = issueToken(customerB, "CUSTOMER", "Divya", "divya@example.com");
        String providerToken = issueToken(UUID.randomUUID(), "PROVIDER", "Prov", "prov@example.com");

        // Provider cannot access customer addresses
        mockMvc.perform(get("/api/users/me/addresses")
                        .header("Authorization", "Bearer " + providerToken))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.error").value("FORBIDDEN"));

        // Validation failure on pincode
        mockMvc.perform(post("/api/users/me/addresses")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "label": "Home",
                                  "line1": "12 Gandhi Nagar",
                                  "city": "Chennai",
                                  "state": "Tamil Nadu",
                                  "pincode": "60001",
                                  "isDefault": false
                                }
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("VALIDATION_ERROR"));

        // First address becomes default even if isDefault=false
        MvcResult firstCreate = mockMvc.perform(post("/api/users/me/addresses")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "label": "Home",
                                  "line1": "12 Gandhi Nagar",
                                  "line2": "Adyar",
                                  "city": "Chennai",
                                  "state": "Tamil Nadu",
                                  "pincode": "600020",
                                  "isDefault": false
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.isDefault").value(true))
                .andReturn();
        String firstId = objectMapper.readTree(firstCreate.getResponse().getContentAsString()).get("id").asText();

        // Second address with isDefault=true replaces default
        MvcResult secondCreate = mockMvc.perform(post("/api/users/me/addresses")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "label": "Office",
                                  "line1": "44 IT Expressway",
                                  "city": "Chennai",
                                  "state": "Tamil Nadu",
                                  "pincode": "600096",
                                  "isDefault": true
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.isDefault").value(true))
                .andReturn();
        String secondId = objectMapper.readTree(secondCreate.getResponse().getContentAsString()).get("id").asText();

        MvcResult listResult = mockMvc.perform(get("/api/users/me/addresses")
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode listJson = objectMapper.readTree(listResult.getResponse().getContentAsString());
        assertThat(listJson.size()).isEqualTo(2);
        assertThat(listJson.get(0).get("id").asText()).isEqualTo(secondId);
        assertThat(listJson.get(0).get("isDefault").asBoolean()).isTrue();
        assertThat(listJson.get(1).get("isDefault").asBoolean()).isFalse();

        // Customer B cannot read, update, or delete Customer A's address
        mockMvc.perform(get("/api/users/me/addresses")
                        .header("Authorization", "Bearer " + tokenB))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));

        mockMvc.perform(put("/api/users/me/addresses/" + firstId)
                        .header("Authorization", "Bearer " + tokenB)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "label": "Hacked",
                                  "line1": "99 Fake Street",
                                  "city": "Chennai",
                                  "state": "Tamil Nadu",
                                  "pincode": "600001",
                                  "isDefault": true
                                }
                                """))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.error").value("NOT_FOUND"));

        mockMvc.perform(delete("/api/users/me/addresses/" + firstId)
                        .header("Authorization", "Bearer " + tokenB))
                .andExpect(status().isNotFound());

        // Internal lookup requires internal API key and matching userId
        mockMvc.perform(get("/internal/addresses/" + secondId)
                        .param("userId", customerA.toString())
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/internal/addresses/" + secondId)
                        .param("userId", customerA.toString())
                        .header("X-Internal-Api-Key", internalApiKey))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(secondId))
                .andExpect(jsonPath("$.pincode").value("600096"));

        mockMvc.perform(get("/internal/addresses/" + secondId)
                        .param("userId", customerB.toString())
                        .header("X-Internal-Api-Key", internalApiKey))
                .andExpect(status().isNotFound());

        // Delete default address (secondId) -> firstId gets promoted to default
        mockMvc.perform(delete("/api/users/me/addresses/" + secondId)
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isNoContent());

        mockMvc.perform(get("/api/users/me/addresses")
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].id").value(firstId))
                .andExpect(jsonPath("$[0].isDefault").value(true));
    }
}
