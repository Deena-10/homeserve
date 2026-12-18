package com.homeserve.booking;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.homeserve.booking.client.AuthServiceClient;
import com.homeserve.booking.client.CatalogClient;
import com.homeserve.booking.client.UserServiceClient;
import com.homeserve.booking.dto.AssignProviderRequest;
import com.homeserve.booking.dto.CancelBookingRequest;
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
import java.time.temporal.ChronoUnit;
import java.util.Date;
import java.util.List;
import java.util.UUID;

import static org.hamcrest.Matchers.greaterThanOrEqualTo;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
class AdminBookingAndEarningsIntegrationTests {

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
    void cleanUp() {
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
                .claim("email", name.toLowerCase().replace(" ", "") + "@example.com")
                .build();
        SignedJWT jwt = new SignedJWT(new JWSHeader(JWSAlgorithm.HS256), claims);
        jwt.sign(new MACSigner(jwtSecret.getBytes(StandardCharsets.UTF_8)));
        return jwt.serialize();
    }

    @Test
    void adminEndpointsAndProviderEarningsAuthorizationAndBusinessFlow() throws Exception {
        UUID customerId = UUID.randomUUID();
        UUID addressId = UUID.randomUUID();
        UUID serviceA = UUID.randomUUID();
        UUID otherService = UUID.randomUUID();
        UUID providerId1 = UUID.randomUUID();
        UUID providerUser1 = UUID.randomUUID();
        UUID providerId2 = UUID.randomUUID();
        UUID providerUser2 = UUID.randomUUID();
        UUID unapprovedProviderId = UUID.randomUUID();
        UUID wrongCityProviderId = UUID.randomUUID();
        UUID wrongServiceProviderId = UUID.randomUUID();
        UUID adminId = UUID.randomUUID();

        String customerToken = issueToken(customerId, "CUSTOMER", "Anu Priya");
        String providerToken1 = issueToken(providerUser1, "PROVIDER", "Karthik");
        String providerToken2 = issueToken(providerUser2, "PROVIDER", "Meena");
        String adminToken = issueToken(adminId, "ADMIN", "Admin User");

        when(catalogClient.getActiveService(serviceA)).thenReturn(new CatalogClient.CatalogServiceSnapshot(
                serviceA, UUID.randomUUID(), "Electrical", "Ceiling Fan Install", "FIXED", new BigDecimal("500.00"), 60, true));
        when(userServiceClient.getOwnedAddress(addressId, customerId)).thenReturn(new AddressSnapshot(
                addressId, "Home", "12 MG Road", null, "Coimbatore", "Tamil Nadu", "641001", null, null));
        when(userServiceClient.getUserSummaryOrNull(customerId))
                .thenReturn(new UserServiceClient.InternalUserSummary(customerId, "Anu Priya", "anu@example.com", "9000000001"));

        when(userServiceClient.getProviderSummary(providerUser1)).thenReturn(new UserServiceClient.InternalProviderSummary(
                providerId1, providerUser1, "Karthik Electricals", "Coimbatore", "APPROVED", true, List.of(serviceA)));
        when(userServiceClient.getProviderSummary(providerId1)).thenReturn(new UserServiceClient.InternalProviderSummary(
                providerId1, providerUser1, "Karthik Electricals", "Coimbatore", "APPROVED", true, List.of(serviceA)));
        when(userServiceClient.getProviderSummary(providerUser2)).thenReturn(new UserServiceClient.InternalProviderSummary(
                providerId2, providerUser2, "Meena Electricals", "Coimbatore", "APPROVED", true, List.of(serviceA)));
        when(userServiceClient.getProviderSummary(providerId2)).thenReturn(new UserServiceClient.InternalProviderSummary(
                providerId2, providerUser2, "Meena Electricals", "Coimbatore", "APPROVED", true, List.of(serviceA)));
        when(userServiceClient.getProviderSummary(unapprovedProviderId)).thenReturn(new UserServiceClient.InternalProviderSummary(
                unapprovedProviderId, UUID.randomUUID(), "Pending Tech", "Coimbatore", "PENDING", false, List.of(serviceA)));
        when(userServiceClient.getProviderSummary(wrongCityProviderId)).thenReturn(new UserServiceClient.InternalProviderSummary(
                wrongCityProviderId, UUID.randomUUID(), "Chennai Tech", "Chennai", "APPROVED", true, List.of(serviceA)));
        when(userServiceClient.getProviderSummary(wrongServiceProviderId)).thenReturn(new UserServiceClient.InternalProviderSummary(
                wrongServiceProviderId, UUID.randomUUID(), "Plumbing Only", "Coimbatore", "APPROVED", true, List.of(otherService)));

        // Authorization matrix for new endpoints
        UUID randomId = UUID.randomUUID();
        mockMvc.perform(get("/api/admin/bookings")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/admin/bookings").header("Authorization", "Bearer " + customerToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/admin/bookings").header("Authorization", "Bearer " + providerToken1))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/admin/bookings/" + randomId).header("Authorization", "Bearer " + providerToken1))
                .andExpect(status().isForbidden());
        mockMvc.perform(patch("/api/admin/bookings/" + randomId + "/assign")
                        .header("Authorization", "Bearer " + providerToken1)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new AssignProviderRequest(providerId1, "Need provider"))))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/admin/bookings/" + randomId + "/cancel")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new CancelBookingRequest("Admin cancel"))))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/admin/stats/bookings")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/admin/stats/bookings").header("Authorization", "Bearer " + providerToken1))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/provider/earnings")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/provider/earnings").header("Authorization", "Bearer " + customerToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/provider/earnings").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isForbidden());

        Instant slot1 = Instant.now().plus(2, ChronoUnit.DAYS).truncatedTo(ChronoUnit.SECONDS);
        Instant slot2 = Instant.now().plus(4, ChronoUnit.DAYS).truncatedTo(ChronoUnit.SECONDS);
        Instant slot3 = Instant.now().plus(6, ChronoUnit.DAYS).truncatedTo(ChronoUnit.SECONDS);
        Instant slot4 = Instant.now().plus(8, ChronoUnit.DAYS).truncatedTo(ChronoUnit.SECONDS);

        // Booking 1: Assigned by admin, reassigned to provider 2, completed with finalPrice 650 and reviewed
        JsonNode b1 = createBooking(customerToken, serviceA, addressId, slot1, "Living room fan");
        String b1Id = b1.get("id").asText();
        String b1Otp = b1.get("completionOtp").asText();

        // Assignment validation rejections
        mockMvc.perform(patch("/api/admin/bookings/" + b1Id + "/assign")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new AssignProviderRequest(unapprovedProviderId, "Testing unapproved"))))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.error").value("PROVIDER_NOT_APPROVED"));

        mockMvc.perform(patch("/api/admin/bookings/" + b1Id + "/assign")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new AssignProviderRequest(wrongServiceProviderId, "Testing service"))))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.error").value("PROVIDER_SERVICE_MISMATCH"));

        mockMvc.perform(patch("/api/admin/bookings/" + b1Id + "/assign")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new AssignProviderRequest(wrongCityProviderId, "Testing city"))))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.error").value("PROVIDER_CITY_MISMATCH"));

        // Create booking in same overlapping slot1 accepted by provider 1
        JsonNode overlapBooking = createBooking(customerToken, serviceA, addressId, slot1, "Bedroom fan");
        String overlapId = overlapBooking.get("id").asText();
        mockMvc.perform(post("/api/provider/bookings/" + overlapId + "/accept")
                        .header("Authorization", "Bearer " + providerToken1))
                .andExpect(status().isOk());

        // Assigning provider 1 to b1 in same slot1 fails with 409 overlap
        mockMvc.perform(patch("/api/admin/bookings/" + b1Id + "/assign")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new AssignProviderRequest(providerId1, "Overlap test"))))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.error").value("PROVIDER_SCHEDULE_CONFLICT"));

        // Complete overlapBooking with provider 1 (estimatedPrice 500.00 fallback)
        completeBooking(providerToken1, overlapId, overlapBooking.get("completionOtp").asText(), null);

        // Now assign b1 to provider 1, then reassign to provider 2
        mockMvc.perform(patch("/api/admin/bookings/" + b1Id + "/assign")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new AssignProviderRequest(providerId1, "Initial assign"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ACCEPTED"))
                .andExpect(jsonPath("$.providerId").value(providerId1.toString()));

        mockMvc.perform(patch("/api/admin/bookings/" + b1Id + "/assign")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new AssignProviderRequest(providerId2, "Customer requested faster arrival"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ACCEPTED"))
                .andExpect(jsonPath("$.providerId").value(providerId2.toString()))
                .andExpect(jsonPath("$.history.length()").value(3));

        // Complete b1 with provider 2 using finalPrice 650.00, and customer reviews
        completeBooking(providerToken2, b1Id, b1Otp, new BigDecimal("650.00"));
        mockMvc.perform(post("/api/bookings/" + b1Id + "/review")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new CreateReviewRequest(5, "Fast work"))))
                .andExpect(status().isCreated());

        // Cannot assign COMPLETED booking -> 409
        mockMvc.perform(patch("/api/admin/bookings/" + b1Id + "/assign")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new AssignProviderRequest(providerId1, "Too late"))))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.error").value("INVALID_STATUS_TRANSITION"));

        // Booking 2 (slot2): admin cancels with reason
        JsonNode b2 = createBooking(customerToken, serviceA, addressId, slot2, "Kitchen light");
        String b2Id = b2.get("id").asText();
        mockMvc.perform(post("/api/admin/bookings/" + b2Id + "/cancel")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new CancelBookingRequest("Customer asked support to cancel"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CANCELLED"))
                .andExpect(jsonPath("$.cancelReason").value("Customer asked support to cancel"));

        // Booking 3 (slot3): left in REQUESTED; Booking 4 (slot4): completed by provider 2 for 750.00
        createBooking(customerToken, serviceA, addressId, slot3, "Hall switch");
        JsonNode b4 = createBooking(customerToken, serviceA, addressId, slot4, "Motor wiring");
        String b4Id = b4.get("id").asText();
        mockMvc.perform(post("/api/provider/bookings/" + b4Id + "/accept")
                        .header("Authorization", "Bearer " + providerToken2))
                .andExpect(status().isOk());
        completeBooking(providerToken2, b4Id, b4.get("completionOtp").asText(), new BigDecimal("750.00"));

        // Admin list with filters & pagination bounds (size=200 clamps cleanly, returns content)
        mockMvc.perform(get("/api/admin/bookings")
                        .header("Authorization", "Bearer " + adminToken)
                        .param("status", "COMPLETED")
                        .param("city", "coimb")
                        .param("q", "Anu")
                        .param("size", "200"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.size").value(100))
                .andExpect(jsonPath("$.totalElements").value(3));

        mockMvc.perform(get("/api/admin/bookings")
                        .header("Authorization", "Bearer " + adminToken)
                        .param("q", b1Id))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1));

        // Admin detail includes invoice and review
        mockMvc.perform(get("/api/admin/bookings/" + b1Id)
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.invoice.totalAmount").value(650.0))
                .andExpect(jsonPath("$.review.rating").value(5));

        // Admin stats: 5 bookings total (overlap + b1 + b2 + b3 + b4): 3 COMPLETED (500 + 650 + 750 = 1900), 1 CANCELLED, 1 REQUESTED
        mockMvc.perform(get("/api/admin/stats/bookings")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalBookings").value(5))
                .andExpect(jsonPath("$.completedCount").value(3))
                .andExpect(jsonPath("$.cancelledCount").value(1))
                .andExpect(jsonPath("$.cancellationRate").value(20.0))
                .andExpect(jsonPath("$.totalRevenue").value(1900.0))
                .andExpect(jsonPath("$.countsByStatus.COMPLETED").value(3))
                .andExpect(jsonPath("$.countsByStatus.REQUESTED").value(1))
                .andExpect(jsonPath("$.topServices[0].serviceName").value("Ceiling Fan Install"))
                .andExpect(jsonPath("$.topServices[0].completedCount").value(3))
                .andExpect(jsonPath("$.bookingsPerDay.length()").value(greaterThanOrEqualTo(1)));

        // Provider 2 earnings: 2 completed jobs (650 + 750 = 1400, avg 700), tested with day/week/month
        mockMvc.perform(get("/api/provider/earnings")
                        .header("Authorization", "Bearer " + providerToken2)
                        .param("groupBy", "day"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalBilledAmount").value(1400.0))
                .andExpect(jsonPath("$.completedJobCount").value(2))
                .andExpect(jsonPath("$.averagePerJob").value(700.0))
                .andExpect(jsonPath("$.jobs.length()").value(2))
                .andExpect(jsonPath("$.jobs[0].invoiceNumber").isNotEmpty())
                .andExpect(jsonPath("$.series.length()").value(greaterThanOrEqualTo(1)));

        mockMvc.perform(get("/api/provider/earnings")
                        .header("Authorization", "Bearer " + providerToken2)
                        .param("groupBy", "week"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.groupBy").value("week"));

        mockMvc.perform(get("/api/provider/earnings")
                        .header("Authorization", "Bearer " + providerToken2)
                        .param("groupBy", "month"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.groupBy").value("month"));

        mockMvc.perform(get("/api/provider/earnings")
                        .header("Authorization", "Bearer " + providerToken2)
                        .param("groupBy", "year"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("INVALID_GROUP_BY"));
    }

    private JsonNode createBooking(
            String customerToken,
            UUID serviceId,
            UUID addressId,
            Instant start,
            String description) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/bookings")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new CreateBookingRequest(serviceId, start, addressId, description))))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString());
    }

    private void completeBooking(String providerToken, String bookingId, String otp, BigDecimal finalPrice)
            throws Exception {
        mockMvc.perform(post("/api/provider/bookings/" + bookingId + "/status")
                        .header("Authorization", "Bearer " + providerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new UpdateBookingStatusRequest(BookingStatus.PROVIDER_ON_THE_WAY, null, null, null))))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/provider/bookings/" + bookingId + "/status")
                        .header("Authorization", "Bearer " + providerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new UpdateBookingStatusRequest(BookingStatus.IN_PROGRESS, null, null, null))))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/provider/bookings/" + bookingId + "/status")
                        .header("Authorization", "Bearer " + providerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new UpdateBookingStatusRequest(BookingStatus.COMPLETED, otp, "Done", finalPrice))))
                .andExpect(status().isOk());
    }
}
