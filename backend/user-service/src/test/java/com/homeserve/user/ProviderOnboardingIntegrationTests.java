package com.homeserve.user;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.homeserve.user.client.CatalogClient;
import com.homeserve.user.entity.ProviderProfile;
import com.homeserve.user.exception.ApiException;
import com.homeserve.user.repository.ProviderProfileRepository;
import com.homeserve.user.storage.InMemoryDocumentStorage;
import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.JWSHeader;
import com.nimbusds.jose.crypto.MACSigner;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.SignedJWT;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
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
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = "app.storage.provider=memory")
@AutoConfigureMockMvc
@Testcontainers
class ProviderOnboardingIntegrationTests {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:17-alpine");

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private InMemoryDocumentStorage inMemoryDocumentStorage;

    @Autowired
    private ProviderProfileRepository providerProfileRepository;

    @MockitoBean
    private CatalogClient catalogClient;

    @Value("${app.jwt.secret}")
    private String jwtSecret;

    @Value("${app.internal-api-key}")
    private String internalApiKey;

    @BeforeEach
    void clearStorageAndProviders() {
        inMemoryDocumentStorage.clear();
        providerProfileRepository.deleteAll();
    }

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
    void fullProviderOnboardingApprovalAndPublicFilteringFlow() throws Exception {
        UUID providerUserA = UUID.randomUUID();
        UUID providerUserB = UUID.randomUUID();
        UUID adminUserId = UUID.randomUUID();
        UUID serviceId = UUID.randomUUID();
        UUID invalidServiceId = UUID.randomUUID();

        String providerTokenA = issueToken(providerUserA, "PROVIDER", "Ravi Kumar", "ravi@example.com");
        String providerTokenB = issueToken(providerUserB, "PROVIDER", "Sita Devi", "sita@example.com");
        String customerToken = issueToken(UUID.randomUUID(), "CUSTOMER", "Anu", "anu@example.com");
        String adminToken = issueToken(adminUserId, "ADMIN", "Admin", "admin@homeserve.local");

        when(catalogClient.getRequiredActiveService(serviceId))
                .thenReturn(new CatalogClient.CatalogServiceItem(serviceId, "Fan Repair", "Electrical", true));
        when(catalogClient.getRequiredActiveService(invalidServiceId))
                .thenThrow(new ApiException(HttpStatus.BAD_REQUEST, "INVALID_SERVICE", "Service not found"));
        when(catalogClient.getServiceSummaries(org.mockito.ArgumentMatchers.anyCollection()))
                .thenReturn(java.util.Map.of(
                        serviceId, new CatalogClient.CatalogServiceItem(serviceId, "Fan Repair", "Electrical", true)));

        // Role enforcement
        mockMvc.perform(get("/api/provider/profile")
                        .header("Authorization", "Bearer " + customerToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/admin/providers")
                        .header("Authorization", "Bearer " + providerTokenA))
                .andExpect(status().isForbidden());

        // Provider A creates profile
        MvcResult createdRes = mockMvc.perform(post("/api/provider/profile")
                        .header("Authorization", "Bearer " + providerTokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "displayName": "Ravi Electricals",
                                  "bio": "Certified residential electrician",
                                  "experienceYears": 6,
                                  "city": "Chennai",
                                  "serviceRadiusKm": 15,
                                  "latitude": 13.0827,
                                  "longitude": 80.2707
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.verificationStatus").value("PENDING"))
                .andExpect(jsonPath("$.online").value(false))
                .andReturn();
        String providerIdA = objectMapper.readTree(createdRes.getResponse().getContentAsString()).get("id").asText();

        // Pending provider is hidden from public endpoints
        mockMvc.perform(get("/api/providers"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(0));
        mockMvc.perform(get("/api/providers/" + providerIdA))
                .andExpect(status().isNotFound());

        // Pending provider cannot go online
        mockMvc.perform(patch("/api/provider/online")
                        .header("Authorization", "Bearer " + providerTokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"online\": true}"))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.error").value("PROVIDER_NOT_APPROVED"));

        // Invalid service ID rejected via catalog client
        mockMvc.perform(put("/api/provider/services")
                        .header("Authorization", "Bearer " + providerTokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "items": [{ "serviceId": "%s", "customPrice": 350 }]
                                }
                                """.formatted(invalidServiceId)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("INVALID_SERVICE"));

        // Valid service saved
        mockMvc.perform(put("/api/provider/services")
                        .header("Authorization", "Bearer " + providerTokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "items": [{ "serviceId": "%s", "customPrice": 350.00 }]
                                }
                                """.formatted(serviceId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].serviceId").value(serviceId.toString()));

        // Availability saved
        mockMvc.perform(put("/api/provider/availability")
                        .header("Authorization", "Bearer " + providerTokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "slots": [
                                    { "dayOfWeek": 1, "startTime": "09:00:00", "endTime": "18:00:00" }
                                  ]
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].dayOfWeek").value(1));

        // Admin cannot approve before ID_PROOF is uploaded
        mockMvc.perform(patch("/api/admin/providers/" + providerIdA + "/verification")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\": \"APPROVED\", \"remarks\": \"Looks good\"}"))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.error").value("PROFILE_INCOMPLETE"));

        // Spoofed PDF magic bytes rejected
        MockMultipartFile spoofedPdf = new MockMultipartFile(
                "file", "id.pdf", "application/pdf", "not-a-real-pdf".getBytes(StandardCharsets.UTF_8));
        mockMvc.perform(multipart("/api/provider/documents")
                        .file(spoofedPdf)
                        .param("docType", "ID_PROOF")
                        .header("Authorization", "Bearer " + providerTokenA))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("INVALID_FILE_TYPE"));

        // Valid PDF uploaded
        byte[] validPdfBytes = "%PDF-1.7\n1 0 obj\n<<>>\nendobj\n".getBytes(StandardCharsets.US_ASCII);
        MockMultipartFile validPdf = new MockMultipartFile(
                "file", "../../aadhaar card.pdf", "application/octet-stream", validPdfBytes);
        MvcResult uploadRes = mockMvc.perform(multipart("/api/provider/documents")
                        .file(validPdf)
                        .param("docType", "ID_PROOF")
                        .header("Authorization", "Bearer " + providerTokenA))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.docType").value("ID_PROOF"))
                .andExpect(jsonPath("$.originalName").value("aadhaar_card.pdf"))
                .andExpect(jsonPath("$.contentType").value("application/pdf"))
                .andExpect(jsonPath("$.objectKey").doesNotExist())
                .andReturn();
        String docId = objectMapper.readTree(uploadRes.getResponse().getContentAsString()).get("id").asText();

        // Provider B cannot download Provider A's document
        mockMvc.perform(post("/api/provider/profile")
                        .header("Authorization", "Bearer " + providerTokenB)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "displayName": "Sita Plumbing",
                                  "bio": "Plumber",
                                  "experienceYears": 4,
                                  "city": "Madurai",
                                  "serviceRadiusKm": 10
                                }
                                """))
                .andExpect(status().isCreated());

        mockMvc.perform(get("/api/provider/documents/" + docId + "/file")
                        .header("Authorization", "Bearer " + providerTokenB))
                .andExpect(status().isNotFound());

        // Provider A and Admin can download document with security headers
        mockMvc.perform(get("/api/provider/documents/" + docId + "/file")
                        .header("Authorization", "Bearer " + providerTokenA))
                .andExpect(status().isOk())
                .andExpect(header().string("X-Content-Type-Options", "nosniff"))
                .andExpect(header().string("Content-Disposition", org.hamcrest.Matchers.containsString("attachment")))
                .andExpect(content().bytes(validPdfBytes));

        mockMvc.perform(get("/api/admin/providers/" + providerIdA + "/documents/" + docId + "/file")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(header().string("X-Content-Type-Options", "nosniff"))
                .andExpect(content().bytes(validPdfBytes));

        // Admin approves provider A -> records reviewerId and unlocks online + public visibility
        mockMvc.perform(get("/api/provider/profile")
                        .header("Authorization", "Bearer " + providerTokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.services[0].serviceName").value("Fan Repair"))
                .andExpect(jsonPath("$.services[0].categoryName").value("Electrical"));

        mockMvc.perform(get("/api/admin/providers")
                        .header("Authorization", "Bearer " + adminToken)
                        .param("status", "PENDING"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].services[0].serviceName").value("Fan Repair"));

        mockMvc.perform(patch("/api/admin/providers/" + providerIdA + "/verification")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\": \"APPROVED\", \"remarks\": \"KYC verified\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.verificationStatus").value("APPROVED"))
                .andExpect(jsonPath("$.reviewedBy").value(adminUserId.toString()))
                .andExpect(jsonPath("$.services[0].serviceName").value("Fan Repair"));

        mockMvc.perform(patch("/api/provider/online")
                        .header("Authorization", "Bearer " + providerTokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"online\": true}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.online").value(true));

        // Public search returns only approved provider A and omits sensitive fields
        MvcResult publicList = mockMvc.perform(get("/api/providers")
                        .param("serviceId", serviceId.toString())
                        .param("city", "chennai"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].displayName").value("Ravi Electricals"))
                .andExpect(jsonPath("$.content[0].services[0].serviceName").value("Fan Repair"))
                .andExpect(jsonPath("$.content[0].services[0].categoryName").value("Electrical"))
                .andReturn();
        JsonNode publicItem = objectMapper.readTree(publicList.getResponse().getContentAsString()).get("content").get(0);
        assertThat(publicItem.has("latitude")).isFalse();
        assertThat(publicItem.has("longitude")).isFalse();
        assertThat(publicItem.has("userId")).isFalse();
        assertThat(publicItem.has("documents")).isFalse();

        MvcResult publicDetail = mockMvc.perform(get("/api/providers/" + providerIdA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.availability[0].dayOfWeek").value(1))
                .andExpect(jsonPath("$.services[0].serviceName").value("Fan Repair"))
                .andReturn();
        JsonNode detailJson = objectMapper.readTree(publicDetail.getResponse().getContentAsString());
        assertThat(detailJson.has("latitude")).isFalse();
        assertThat(detailJson.has("longitude")).isFalse();
        assertThat(detailJson.has("userId")).isFalse();
        assertThat(detailJson.has("documents")).isFalse();

        // Internal provider lookup requires INTERNAL_API_KEY
        mockMvc.perform(get("/internal/providers/" + providerIdA)
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/internal/providers/" + providerIdA)
                        .header("X-Internal-Api-Key", internalApiKey))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.verificationStatus").value("APPROVED"))
                .andExpect(jsonPath("$.offeredServiceIds[0]").value(serviceId.toString()));

        // Internal rating updates ratingAvg and ratingCount accurately
        mockMvc.perform(patch("/internal/providers/" + providerIdA + "/rating")
                        .header("X-Internal-Api-Key", internalApiKey)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"rating\": 5}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.ratingAvg").value(5.0))
                .andExpect(jsonPath("$.ratingCount").value(1));

        mockMvc.perform(patch("/internal/providers/" + providerIdA + "/rating")
                        .header("X-Internal-Api-Key", internalApiKey)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"rating\": 4}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.ratingAvg").value(4.5))
                .andExpect(jsonPath("$.ratingCount").value(2));

        mockMvc.perform(get("/api/providers")
                        .param("serviceId", serviceId.toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].ratingAvg").value(4.5))
                .andExpect(jsonPath("$.content[0].ratingCount").value(2));
    }

    @Test
    void approvalReturnsAllUnmetRequirementsUntilComplete() throws Exception {
        UUID providerUserId = UUID.randomUUID();
        UUID adminUserId = UUID.randomUUID();
        UUID serviceId = UUID.randomUUID();
        String providerToken = issueToken(providerUserId, "PROVIDER", "Meena", "meena@example.com");
        String adminToken = issueToken(adminUserId, "ADMIN", "Admin", "admin@homeserve.local");

        when(catalogClient.getRequiredActiveService(serviceId))
                .thenReturn(new CatalogClient.CatalogServiceItem(serviceId, "Switch Repair", "Electrical", true));

        // 1. Blank bio -> fails bio, service, and ID_PROOF simultaneously
        MvcResult createdRes = mockMvc.perform(post("/api/provider/profile")
                        .header("Authorization", "Bearer " + providerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "displayName": "Meena Services",
                                  "bio": "   ",
                                  "experienceYears": 2,
                                  "city": "Madurai",
                                  "serviceRadiusKm": 10
                                }
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        UUID providerId = UUID.fromString(
                objectMapper.readTree(createdRes.getResponse().getContentAsString()).get("id").asText());

        mockMvc.perform(patch("/api/admin/providers/" + providerId + "/verification")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\": \"APPROVED\", \"remarks\": null}"))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.error").value("PROFILE_INCOMPLETE"))
                .andExpect(jsonPath("$.unmetRequirements.length()").value(3))
                .andExpect(jsonPath("$.unmetRequirements[0]").value("Bio is required before approval"))
                .andExpect(jsonPath("$.unmetRequirements[1]").value("At least one offered service is required before approval"))
                .andExpect(jsonPath("$.unmetRequirements[2]").value("At least one ID_PROOF document is required before approval"));

        // 2. Fix bio -> now fails service and ID_PROOF
        mockMvc.perform(put("/api/provider/profile")
                        .header("Authorization", "Bearer " + providerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "displayName": "Meena Services",
                                  "bio": "Licensed residential repair technician",
                                  "experienceYears": 2,
                                  "city": "Madurai",
                                  "serviceRadiusKm": 10
                                }
                                """))
                .andExpect(status().isOk());

        mockMvc.perform(patch("/api/admin/providers/" + providerId + "/verification")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\": \"APPROVED\", \"remarks\": null}"))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.unmetRequirements.length()").value(2))
                .andExpect(jsonPath("$.unmetRequirements[0]").value("At least one offered service is required before approval"))
                .andExpect(jsonPath("$.unmetRequirements[1]").value("At least one ID_PROOF document is required before approval"));

        // 3. Add service + ADDRESS_PROOF only -> still fails ID_PROOF
        mockMvc.perform(put("/api/provider/services")
                        .header("Authorization", "Bearer " + providerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"items\":[{\"serviceId\":\"%s\",\"customPrice\":250}]}".formatted(serviceId)))
                .andExpect(status().isOk());

        byte[] pngBytes = new byte[]{(byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x01};
        mockMvc.perform(multipart("/api/provider/documents")
                        .file(new MockMultipartFile("file", "address.png", "image/png", pngBytes))
                        .param("docType", "ADDRESS_PROOF")
                        .header("Authorization", "Bearer " + providerToken))
                .andExpect(status().isCreated());

        mockMvc.perform(patch("/api/admin/providers/" + providerId + "/verification")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\": \"APPROVED\", \"remarks\": null}"))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.unmetRequirements.length()").value(1))
                .andExpect(jsonPath("$.unmetRequirements[0]").value("At least one ID_PROOF document is required before approval"));

        // 4. Upload ID_PROOF + blank displayName/city persisted -> tests displayName and city checks
        byte[] pdfBytes = "%PDF-1.7\n1 0 obj\n<<>>\nendobj\n".getBytes(StandardCharsets.US_ASCII);
        mockMvc.perform(multipart("/api/provider/documents")
                        .file(new MockMultipartFile("file", "id.pdf", "application/pdf", pdfBytes))
                        .param("docType", "ID_PROOF")
                        .header("Authorization", "Bearer " + providerToken))
                .andExpect(status().isCreated());

        ProviderProfile persisted = providerProfileRepository.findById(providerId).orElseThrow();
        persisted.setDisplayName(" ");
        persisted.setCity(" ");
        providerProfileRepository.saveAndFlush(persisted);

        mockMvc.perform(patch("/api/admin/providers/" + providerId + "/verification")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\": \"APPROVED\", \"remarks\": null}"))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.unmetRequirements.length()").value(2))
                .andExpect(jsonPath("$.unmetRequirements[0]").value("Display name is required before approval"))
                .andExpect(jsonPath("$.unmetRequirements[1]").value("City is required before approval"));

        // 5. Restore displayName and city -> approval succeeds
        persisted.setDisplayName("Meena Services");
        persisted.setCity("Madurai");
        providerProfileRepository.saveAndFlush(persisted);

        mockMvc.perform(patch("/api/admin/providers/" + providerId + "/verification")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\": \"APPROVED\", \"remarks\": \"All items checked\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.verificationStatus").value("APPROVED"));
    }

    @Test
    void resubmitFlowWritesEventsDeletesDocumentsAndEnforcesApprovedAndSuspendedLocks() throws Exception {
        UUID providerUserId = UUID.randomUUID();
        UUID otherProviderUserId = UUID.randomUUID();
        UUID adminUserId = UUID.randomUUID();
        UUID serviceId = UUID.randomUUID();

        String providerToken = issueToken(providerUserId, "PROVIDER", "Karthik", "karthik@example.com");
        String otherToken = issueToken(otherProviderUserId, "PROVIDER", "Priya", "priya@example.com");
        String adminToken = issueToken(adminUserId, "ADMIN", "Admin", "admin@homeserve.local");

        when(catalogClient.getRequiredActiveService(serviceId))
                .thenReturn(new CatalogClient.CatalogServiceItem(serviceId, "Pipe Leak Fix", "Plumbing", true));
        when(catalogClient.getServiceSummaries(org.mockito.ArgumentMatchers.anyCollection()))
                .thenReturn(java.util.Map.of(
                        serviceId, new CatalogClient.CatalogServiceItem(serviceId, "Pipe Leak Fix", "Plumbing", true)));

        // Provider submits onboarding profile with missing ID_PROOF (uploads ADDRESS_PROOF only)
        MvcResult createdRes = mockMvc.perform(post("/api/provider/profile")
                        .header("Authorization", "Bearer " + providerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "displayName": "Karthik Plumbing",
                                  "bio": "Experienced residential plumber",
                                  "experienceYears": 4,
                                  "city": "Coimbatore",
                                  "serviceRadiusKm": 12
                                }
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        String providerId = objectMapper.readTree(createdRes.getResponse().getContentAsString()).get("id").asText();

        mockMvc.perform(put("/api/provider/services")
                        .header("Authorization", "Bearer " + providerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"items\":[{\"serviceId\":\"%s\",\"customPrice\":300}]}".formatted(serviceId)))
                .andExpect(status().isOk());

        byte[] pngBytes = new byte[]{(byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x01};
        MvcResult wrongDocRes = mockMvc.perform(multipart("/api/provider/documents")
                        .file(new MockMultipartFile("file", "address.png", "image/png", pngBytes))
                        .param("docType", "ADDRESS_PROOF")
                        .header("Authorization", "Bearer " + providerToken))
                .andExpect(status().isCreated())
                .andReturn();
        String wrongDocId = objectMapper.readTree(wrongDocRes.getResponse().getContentAsString()).get("id").asText();

        // Resubmit rejected with 409 while still PENDING
        mockMvc.perform(post("/api/provider/verification/resubmit")
                        .header("Authorization", "Bearer " + providerToken))
                .andExpect(status().isConflict());

        // Admin rejects with remarks
        mockMvc.perform(patch("/api/admin/providers/" + providerId + "/verification")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\": \"REJECTED\", \"remarks\": \"Please upload government ID proof\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.verificationStatus").value("REJECTED"));

        mockMvc.perform(get("/api/provider/profile")
                        .header("Authorization", "Bearer " + providerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.verificationStatus").value("REJECTED"))
                .andExpect(jsonPath("$.latestRejectionRemarks").value("Please upload government ID proof"))
                .andExpect(jsonPath("$.canResubmit").value(true));

        // Another provider cannot delete Karthik's document
        mockMvc.perform(post("/api/provider/profile")
                        .header("Authorization", "Bearer " + otherToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "displayName": "Priya Care",
                                  "bio": "Cleaner",
                                  "experienceYears": 2,
                                  "city": "Coimbatore",
                                  "serviceRadiusKm": 10
                                }
                                """))
                .andExpect(status().isCreated());
        mockMvc.perform(delete("/api/provider/documents/" + wrongDocId)
                        .header("Authorization", "Bearer " + otherToken))
                .andExpect(status().isNotFound());

        // Owner deletes wrong document while REJECTED
        mockMvc.perform(delete("/api/provider/documents/" + wrongDocId)
                        .header("Authorization", "Bearer " + providerToken))
                .andExpect(status().isNoContent());

        // Resubmit without ID_PROOF returns 422 with unmetRequirements
        mockMvc.perform(post("/api/provider/verification/resubmit")
                        .header("Authorization", "Bearer " + providerToken))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.unmetRequirements[0]").value("At least one ID_PROOF document is required before approval"));

        // Upload valid ID_PROOF and resubmit -> PENDING + resubmitted badge on admin pending list
        byte[] pdfBytes = "%PDF-1.7\n1 0 obj\n<<>>\nendobj\n".getBytes(StandardCharsets.US_ASCII);
        MvcResult idDocRes = mockMvc.perform(multipart("/api/provider/documents")
                        .file(new MockMultipartFile("file", "id.pdf", "application/pdf", pdfBytes))
                        .param("docType", "ID_PROOF")
                        .header("Authorization", "Bearer " + providerToken))
                .andExpect(status().isCreated())
                .andReturn();
        String idDocId = objectMapper.readTree(idDocRes.getResponse().getContentAsString()).get("id").asText();

        mockMvc.perform(post("/api/provider/verification/resubmit")
                        .header("Authorization", "Bearer " + providerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.verificationStatus").value("PENDING"))
                .andExpect(jsonPath("$.canResubmit").value(false))
                .andExpect(jsonPath("$.latestRejectionRemarks").value("Please upload government ID proof"));

        mockMvc.perform(get("/api/admin/providers")
                        .header("Authorization", "Bearer " + adminToken)
                        .param("status", "PENDING"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[?(@.id=='" + providerId + "')].resubmitted").value(org.hamcrest.Matchers.contains(true)));

        // Admin approves -> history contains 4 ordered events
        mockMvc.perform(patch("/api/admin/providers/" + providerId + "/verification")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\": \"APPROVED\", \"remarks\": \"ID verified\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.verificationHistory.length()").value(4))
                .andExpect(jsonPath("$.verificationHistory[0].toStatus").value("PENDING"))
                .andExpect(jsonPath("$.verificationHistory[1].toStatus").value("REJECTED"))
                .andExpect(jsonPath("$.verificationHistory[2].toStatus").value("PENDING"))
                .andExpect(jsonPath("$.verificationHistory[3].toStatus").value("APPROVED"));

        // Approved profile blocks edits and document deletion with 409
        mockMvc.perform(delete("/api/provider/documents/" + idDocId)
                        .header("Authorization", "Bearer " + providerToken))
                .andExpect(status().isConflict());
        mockMvc.perform(put("/api/provider/profile")
                        .header("Authorization", "Bearer " + providerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "displayName": "Karthik Plumbing Updated",
                                  "bio": "Experienced residential plumber",
                                  "experienceYears": 4,
                                  "city": "Coimbatore",
                                  "serviceRadiusKm": 12
                                }
                                """))
                .andExpect(status().isConflict());

        // Suspended profile returns 409 "Contact support" on resubmit
        mockMvc.perform(patch("/api/admin/providers/" + providerId + "/verification")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\": \"SUSPENDED\", \"remarks\": \"Policy hold\"}"))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/provider/verification/resubmit")
                        .header("Authorization", "Bearer " + providerToken))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("Contact support"));
    }

    @Test
    void adminProviderStatsAndFilteredListRequireAdminAndReturnCounts() throws Exception {
        UUID providerUserId = UUID.randomUUID();
        UUID serviceId = UUID.randomUUID();
        String providerToken = issueToken(providerUserId, "PROVIDER", "Meena", "meena@example.com");
        String customerToken = issueToken(UUID.randomUUID(), "CUSTOMER", "Anu", "anu@example.com");
        String adminToken = issueToken(UUID.randomUUID(), "ADMIN", "Admin", "admin@homeserve.local");

        when(catalogClient.getRequiredActiveService(serviceId))
                .thenReturn(new CatalogClient.CatalogServiceItem(serviceId, "AC Service", "AC Repair", true));
        when(catalogClient.getServiceSummaries(org.mockito.ArgumentMatchers.anyCollection()))
                .thenReturn(java.util.Map.of(serviceId,
                        new CatalogClient.CatalogServiceItem(serviceId, "AC Service", "AC Repair", true)));

        mockMvc.perform(post("/api/provider/profile")
                        .header("Authorization", "Bearer " + providerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "displayName": "Meena CoolTech",
                                  "bio": "AC technician",
                                  "experienceYears": 6,
                                  "city": "Coimbatore",
                                  "serviceRadiusKm": 15
                                }
                                """))
                .andExpect(status().isCreated());

        mockMvc.perform(put("/api/provider/services")
                        .header("Authorization", "Bearer " + providerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"items\":[{\"serviceId\":\"" + serviceId + "\"}]}"))
                .andExpect(status().isOk());

        // Anonymous and non-ADMIN are rejected on /api/admin/providers/stats
        mockMvc.perform(get("/api/admin/providers/stats")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/admin/providers/stats")
                        .header("Authorization", "Bearer " + customerToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/admin/providers/stats")
                        .header("Authorization", "Bearer " + providerToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/admin/providers/stats")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalProviders").value(1))
                .andExpect(jsonPath("$.byVerificationStatus.PENDING").value(1))
                .andExpect(jsonPath("$.onlineCount").value(0));

        mockMvc.perform(get("/api/admin/providers")
                        .header("Authorization", "Bearer " + adminToken)
                        .param("serviceId", serviceId.toString())
                        .param("city", "coimb"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(1))
                .andExpect(jsonPath("$.content[0].displayName").value("Meena CoolTech"));

        mockMvc.perform(get("/api/admin/providers")
                        .header("Authorization", "Bearer " + adminToken)
                        .param("serviceId", serviceId.toString())
                        .param("city", "Madurai"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(0));
    }
}
