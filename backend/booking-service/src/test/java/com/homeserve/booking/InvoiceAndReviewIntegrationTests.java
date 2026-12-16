package com.homeserve.booking;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.homeserve.booking.client.AuthServiceClient;
import com.homeserve.booking.client.CatalogClient;
import com.homeserve.booking.client.UserServiceClient;
import com.homeserve.booking.dto.CreateBookingRequest;
import com.homeserve.booking.dto.CreateReviewRequest;
import com.homeserve.booking.dto.UpdateBookingStatusRequest;
import com.homeserve.booking.entity.AddressSnapshot;
import com.homeserve.booking.entity.BookingStatus;
import com.homeserve.booking.repository.BookingRepository;
import com.homeserve.booking.repository.InvoiceRepository;
import com.homeserve.booking.repository.ReviewRepository;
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
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.Year;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.Date;
import java.util.List;
import java.util.UUID;

import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
class InvoiceAndReviewIntegrationTests {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:17-alpine");

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private BookingRepository bookingRepository;

    @Autowired
    private InvoiceRepository invoiceRepository;

    @Autowired
    private ReviewRepository reviewRepository;

    @MockitoBean
    private CatalogClient catalogClient;

    @MockitoBean
    private UserServiceClient userServiceClient;

    @MockitoBean
    private AuthServiceClient authServiceClient;

    @Value("${app.jwt.secret}")
    private String jwtSecret;

    @BeforeEach
    void setUp() {
        reviewRepository.deleteAll();
        invoiceRepository.deleteAll();
        bookingRepository.deleteAll();
    }

    private String issueToken(UUID userId, String role, String name) throws Exception {
        Instant now = Instant.now();
        JWTClaimsSet claims = new JWTClaimsSet.Builder()
                .issuer("homeserve-auth")
                .subject(userId.toString())
                .issueTime(Date.from(now))
                .expirationTime(Date.from(now.plusSeconds(600)))
                .claim("role", role)
                .claim("name", name)
                .claim("email", "user@example.com")
                .build();
        SignedJWT jwt = new SignedJWT(new JWSHeader(JWSAlgorithm.HS256), claims);
        jwt.sign(new MACSigner(jwtSecret.getBytes(StandardCharsets.UTF_8)));
        return jwt.serialize();
    }

    @Test
    void invoiceGenerationAccessChecksAndSingleReviewEnforcement() throws Exception {
        UUID customerId = UUID.randomUUID();
        UUID otherCustomerId = UUID.randomUUID();
        UUID serviceId = UUID.randomUUID();
        UUID addressId = UUID.randomUUID();
        UUID provUserId = UUID.randomUUID();
        UUID provProfileId = UUID.randomUUID();
        UUID otherProvUserId = UUID.randomUUID();

        String customerToken = issueToken(customerId, "CUSTOMER", "Asha Nair");
        String otherCustomerToken = issueToken(otherCustomerId, "CUSTOMER", "Other Customer");
        String provToken = issueToken(provUserId, "PROVIDER", "Karthik");
        String otherProvToken = issueToken(otherProvUserId, "PROVIDER", "Other Provider");
        String adminToken = issueToken(UUID.randomUUID(), "ADMIN", "Admin");

        when(catalogClient.getActiveService(serviceId)).thenReturn(new CatalogClient.CatalogServiceSnapshot(
                serviceId, UUID.randomUUID(), "Cleaner", "Home Deep Cleaning", "FIXED", new BigDecimal("1999.00"), 120, true));
        when(userServiceClient.getOwnedAddress(addressId, customerId)).thenReturn(new AddressSnapshot(
                addressId, "Home", "12 RS Puram", null, "Coimbatore", "TN", "641002", null, null));
        when(userServiceClient.getUserSummaryOrNull(customerId)).thenReturn(
                new UserServiceClient.InternalUserSummary(customerId, "Asha Nair", "asha@example.com", "9000000001"));
        when(userServiceClient.getProviderSummary(provUserId)).thenReturn(
                new UserServiceClient.InternalProviderSummary(
                        provProfileId, provUserId, "Karthik Home Care", "Coimbatore", "APPROVED", true, List.of(serviceId)));

        Instant start = Instant.now().plus(2, ChronoUnit.DAYS).truncatedTo(ChronoUnit.SECONDS);
        MvcResult createdRes = mockMvc.perform(post("/api/bookings")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new CreateBookingRequest(serviceId, start, addressId, "Full 2BHK deep clean needed"))))
                .andExpect(status().isCreated())
                .andReturn();
        JsonNode createdJson = objectMapper.readTree(createdRes.getResponse().getContentAsString());
        UUID bookingId = UUID.fromString(createdJson.get("id").asText());
        String otp = createdJson.get("completionOtp").asText();

        // Review before completion is rejected with 422
        mockMvc.perform(post("/api/bookings/{id}/review", bookingId)
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new CreateReviewRequest(5, "Too early"))))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.error").value("BOOKING_NOT_COMPLETED"));

        // Accept and complete with OTP
        mockMvc.perform(post("/api/provider/bookings/{id}/accept", bookingId)
                        .header("Authorization", "Bearer " + provToken))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/provider/bookings/{id}/status", bookingId)
                        .header("Authorization", "Bearer " + provToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new UpdateBookingStatusRequest(BookingStatus.PROVIDER_ON_THE_WAY, null, null, null))))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/provider/bookings/{id}/status", bookingId)
                        .header("Authorization", "Bearer " + provToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new UpdateBookingStatusRequest(BookingStatus.IN_PROGRESS, null, null, null))))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/provider/bookings/{id}/status", bookingId)
                        .header("Authorization", "Bearer " + provToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new UpdateBookingStatusRequest(BookingStatus.COMPLETED, otp, "Done", new BigDecimal("2200.00")))))
                .andExpect(status().isOk());

        // Customer and assigned provider can read invoice; non-participants cannot
        String expectedPrefix = "HS-" + Year.now(ZoneOffset.UTC).getValue() + "-";
        mockMvc.perform(get("/api/bookings/{id}/invoice", bookingId)
                        .header("Authorization", "Bearer " + customerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.invoiceNumber").value(org.hamcrest.Matchers.startsWith(expectedPrefix)))
                .andExpect(jsonPath("$.customerName").value("Asha Nair"))
                .andExpect(jsonPath("$.providerName").value("Karthik Home Care"))
                .andExpect(jsonPath("$.lineItems[0].serviceName").value("Home Deep Cleaning"))
                .andExpect(jsonPath("$.lineItems[0].amount").value(2200.00))
                .andExpect(jsonPath("$.taxPercent").value(0.00))
                .andExpect(jsonPath("$.totalAmount").value(2200.00))
                .andExpect(jsonPath("$.paymentNote").value("Pay on service"));

        mockMvc.perform(get("/api/bookings/{id}/invoice", bookingId)
                        .header("Authorization", "Bearer " + provToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalAmount").value(2200.00));

        mockMvc.perform(get("/api/bookings/{id}/invoice", bookingId)
                        .header("Authorization", "Bearer " + otherCustomerToken))
                .andExpect(status().isNotFound());
        mockMvc.perform(get("/api/bookings/{id}/invoice", bookingId)
                        .header("Authorization", "Bearer " + otherProvToken))
                .andExpect(status().isNotFound());
        mockMvc.perform(get("/api/bookings/{id}/invoice", bookingId)
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isForbidden());

        // Only booking customer can review
        mockMvc.perform(post("/api/bookings/{id}/review", bookingId)
                        .header("Authorization", "Bearer " + otherCustomerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new CreateReviewRequest(1, "Not mine"))))
                .andExpect(status().isNotFound());

        // First review succeeds and updates provider rating via user-service client
        mockMvc.perform(post("/api/bookings/{id}/review", bookingId)
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new CreateReviewRequest(5, "Spotless work!"))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.rating").value(5))
                .andExpect(jsonPath("$.comment").value("Spotless work!"))
                .andExpect(jsonPath("$.serviceName").value("Home Deep Cleaning"));

        verify(userServiceClient).updateProviderRating(provProfileId, 5);

        // Second review rejected with 409
        mockMvc.perform(post("/api/bookings/{id}/review", bookingId)
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new CreateReviewRequest(4, "Duplicate"))))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.error").value("REVIEW_ALREADY_EXISTS"));

        // Provider sees review in My Reviews
        mockMvc.perform(get("/api/provider/reviews")
                        .header("Authorization", "Bearer " + provToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].rating").value(5))
                .andExpect(jsonPath("$.content[0].comment").value("Spotless work!"));
    }
}
