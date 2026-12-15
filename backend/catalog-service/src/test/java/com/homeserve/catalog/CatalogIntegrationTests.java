package com.homeserve.catalog;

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

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
class CatalogIntegrationTests {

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

    private String issueToken(String role) throws Exception {
        Instant now = Instant.now();
        JWTClaimsSet claims = new JWTClaimsSet.Builder()
                .issuer("homeserve-auth")
                .subject(UUID.randomUUID().toString())
                .issueTime(Date.from(now))
                .expirationTime(Date.from(now.plusSeconds(300)))
                .claim("role", role)
                .claim("name", role + " User")
                .claim("email", role.toLowerCase() + "@example.com")
                .build();
        SignedJWT jwt = new SignedJWT(new JWSHeader(JWSAlgorithm.HS256), claims);
        jwt.sign(new MACSigner(jwtSecret.getBytes(StandardCharsets.UTF_8)));
        return jwt.serialize();
    }

    @Test
    void seedDataIsPublicWithoutTokenAndSupportsSearchAndDetail() throws Exception {
        MvcResult catResult = mockMvc.perform(get("/api/catalog/categories"))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode categories = objectMapper.readTree(catResult.getResponse().getContentAsString());
        assertThat(categories.size()).isGreaterThanOrEqualTo(7);

        MvcResult searchResult = mockMvc.perform(get("/api/catalog/services")
                        .param("q", "Fan"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].name").value("[Sample] Ceiling Fan Installation & Repair"))
                .andReturn();
        String serviceId = objectMapper.readTree(searchResult.getResponse().getContentAsString())
                .get("content").get(0).get("id").asText();

        mockMvc.perform(get("/api/catalog/services/" + serviceId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(serviceId))
                .andExpect(jsonPath("$.pricingType").value("FIXED"));
    }

    @Test
    void adminEndpointsRequireAdminRoleAndHideInactiveItemsFromPublic() throws Exception {
        String customerToken = issueToken("CUSTOMER");
        String adminToken = issueToken("ADMIN");

        // Unauthenticated and CUSTOMER rejected
        mockMvc.perform(get("/api/admin/catalog/categories"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/admin/catalog/categories")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name": "Solar Care"
                                }
                                """))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.error").value("FORBIDDEN"));

        // Validation error on negative basePrice
        mockMvc.perform(post("/api/admin/catalog/services")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "categoryId": "11111111-1111-1111-1111-111111111101",
                                  "name": "Invalid Price Service",
                                  "pricingType": "FIXED",
                                  "basePrice": -50
                                }
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("VALIDATION_ERROR"));

        // Admin creates category -> slug generated
        MvcResult createdCatRes = mockMvc.perform(post("/api/admin/catalog/categories")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name": "Appliance Care",
                                  "description": "Washing machine and fridge service"
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.slug").value("appliance-care"))
                .andExpect(jsonPath("$.active").value(true))
                .andReturn();
        String categoryId = objectMapper.readTree(createdCatRes.getResponse().getContentAsString()).get("id").asText();

        // Admin creates service under new category
        MvcResult createdSvcRes = mockMvc.perform(post("/api/admin/catalog/services")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "categoryId": "%s",
                                  "name": "Washing Machine Drain Check",
                                  "description": "Inspect inlet valve and drain pump",
                                  "pricingType": "FIXED",
                                  "basePrice": 449.00,
                                  "unit": "per visit",
                                  "durationMinutes": 45
                                }
                                """.formatted(categoryId)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.active").value(true))
                .andReturn();
        String serviceId = objectMapper.readTree(createdSvcRes.getResponse().getContentAsString()).get("id").asText();

        // Public sees it
        mockMvc.perform(get("/api/catalog/services/" + serviceId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Washing Machine Drain Check"));

        // Deactivate service -> hidden from public, visible to admin & internal
        mockMvc.perform(delete("/api/admin/catalog/services/" + serviceId)
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isNoContent());

        mockMvc.perform(get("/api/catalog/services/" + serviceId))
                .andExpect(status().isNotFound());

        mockMvc.perform(get("/api/catalog/services")
                        .param("categoryId", categoryId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(0));

        mockMvc.perform(get("/api/admin/catalog/services")
                        .header("Authorization", "Bearer " + adminToken)
                        .param("categoryId", categoryId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].active").value(false));

        // Internal lookup requires X-Internal-Api-Key
        mockMvc.perform(get("/internal/services/" + serviceId)
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/internal/services/" + serviceId)
                        .header("X-Internal-Api-Key", internalApiKey))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(serviceId))
                .andExpect(jsonPath("$.active").value(false));

        // Reactivate service, then deactivate parent category -> service hidden from public
        mockMvc.perform(put("/api/admin/catalog/services/" + serviceId)
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "categoryId": "%s",
                                  "name": "Washing Machine Drain Check",
                                  "description": "Inspect inlet valve and drain pump",
                                  "pricingType": "FIXED",
                                  "basePrice": 449.00,
                                  "unit": "per visit",
                                  "durationMinutes": 45,
                                  "active": true
                                }
                                """.formatted(categoryId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.active").value(true));

        mockMvc.perform(delete("/api/admin/catalog/categories/" + categoryId)
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isNoContent());

        mockMvc.perform(get("/api/catalog/services/" + serviceId))
                .andExpect(status().isNotFound());
    }

    @Test
    void internalBatchLookupRequiresApiKeyReturnsSummariesAndEnforcesMaxIds() throws Exception {
        String seededId1 = "22222222-2222-2222-2222-222222222101";
        String seededId2 = "22222222-2222-2222-2222-222222222103";
        String unknownId = UUID.randomUUID().toString();

        mockMvc.perform(get("/internal/services").param("ids", seededId1))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/internal/services")
                        .header("X-Internal-Api-Key", "wrong-key")
                        .param("ids", seededId1))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/internal/services")
                        .header("X-Internal-Api-Key", internalApiKey)
                        .param("ids", seededId1 + "," + seededId2 + "," + unknownId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[*].id").value(org.hamcrest.Matchers.containsInAnyOrder(seededId1, seededId2)))
                .andExpect(jsonPath("$[0].name").isNotEmpty())
                .andExpect(jsonPath("$[0].categoryName").isNotEmpty())
                .andExpect(jsonPath("$[0].active").value(true));

        String tooManyIds = java.util.stream.IntStream.range(0, 101)
                .mapToObj(i -> UUID.randomUUID().toString())
                .collect(java.util.stream.Collectors.joining(","));

        mockMvc.perform(get("/internal/services")
                        .header("X-Internal-Api-Key", internalApiKey)
                        .param("ids", tooManyIds))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("TOO_MANY_IDS"));
    }
}
