package com.homeserve.booking;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.homeserve.booking.client.AuthServiceClient;
import com.homeserve.booking.client.CatalogClient;
import com.homeserve.booking.client.UserServiceClient;
import com.homeserve.booking.dto.CreateBookingRequest;
import com.homeserve.booking.dto.UpdateBookingStatusRequest;
import com.homeserve.booking.entity.AddressSnapshot;
import com.homeserve.booking.entity.BookingStatus;
import com.homeserve.booking.repository.BookingRepository;
import com.homeserve.booking.service.ProviderBookingService;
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
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Date;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
class ProviderBookingIntegrationTests {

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
    private ProviderBookingService providerBookingService;

    @Autowired
    private JdbcTemplate jdbcTemplate;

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
    void concurrentAcceptAllowsOnlyOneWinnerAndChecksOverlap() throws Exception {
        UUID customerId = UUID.randomUUID();
        UUID serviceId = UUID.randomUUID();
        UUID addressId = UUID.randomUUID();
        UUID prov1User = UUID.randomUUID();
        UUID prov1Profile = UUID.randomUUID();
        UUID prov2User = UUID.randomUUID();
        UUID prov2Profile = UUID.randomUUID();

        String custToken = issueToken(customerId, "CUSTOMER", "Asha Nair");
        String prov1Token = issueToken(prov1User, "PROVIDER", "Karthik");
        String prov2Token = issueToken(prov2User, "PROVIDER", "Meena");

        when(catalogClient.getActiveService(serviceId)).thenReturn(new CatalogClient.CatalogServiceSnapshot(
                serviceId, UUID.randomUUID(), "AC Repair", "AC Service", "FIXED", new BigDecimal("799.00"), 60, true));
        when(userServiceClient.getOwnedAddress(addressId, customerId)).thenReturn(new AddressSnapshot(
                addressId, "Home", "12 RS Puram", null, "Coimbatore", "TN", "641002", null, null));
        when(userServiceClient.getUserSummaryOrNull(customerId)).thenReturn(
                new UserServiceClient.InternalUserSummary(customerId, "Asha Nair", "asha@example.com", "9000000001"));

        when(userServiceClient.getProviderSummary(prov1User)).thenReturn(
                new UserServiceClient.InternalProviderSummary(
                        prov1Profile, prov1User, "Karthik Home Care", "Coimbatore", "APPROVED", true, List.of(serviceId)));
        when(userServiceClient.getProviderSummary(prov2User)).thenReturn(
                new UserServiceClient.InternalProviderSummary(
                        prov2Profile, prov2User, "Meena Sparkle", "Coimbatore", "APPROVED", true, List.of(serviceId)));

        Instant slot1 = Instant.now().plus(2, ChronoUnit.DAYS).truncatedTo(ChronoUnit.SECONDS);
        MvcResult create1 = mockMvc.perform(post("/api/bookings")
                        .header("Authorization", "Bearer " + custToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new CreateBookingRequest(serviceId, slot1, addressId, "Bedroom AC service needed"))))
                .andExpect(status().isCreated())
                .andReturn();
        UUID booking1 = UUID.fromString(objectMapper.readTree(create1.getResponse().getContentAsString()).get("id").asText());

        // Provider 1 sees redacted info before accept and cannot view full booking detail yet
        mockMvc.perform(get("/api/provider/bookings/requests")
                        .header("Authorization", "Bearer " + prov1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].customerFirstName").value("Asha"))
                .andExpect(jsonPath("$.content[0].area").value("Home, Coimbatore 641002"))
                .andExpect(jsonPath("$.content[0].addressSnapshot").doesNotExist())
                .andExpect(jsonPath("$.content[0].customerPhone").doesNotExist());

        mockMvc.perform(get("/api/bookings/{id}", booking1)
                        .header("Authorization", "Bearer " + prov1Token))
                .andExpect(status().isNotFound());

        // Simultaneous accept from 2 providers: exactly 1 wins with 200, loser gets 409
        ExecutorService pool = Executors.newFixedThreadPool(2);
        CountDownLatch ready = new CountDownLatch(2);
        CountDownLatch start = new CountDownLatch(1);
        try {
            Future<Integer> f1 = pool.submit(() -> {
                ready.countDown();
                start.await();
                return mockMvc.perform(post("/api/provider/bookings/{id}/accept", booking1)
                                .header("Authorization", "Bearer " + prov1Token))
                        .andReturn().getResponse().getStatus();
            });
            Future<Integer> f2 = pool.submit(() -> {
                ready.countDown();
                start.await();
                return mockMvc.perform(post("/api/provider/bookings/{id}/accept", booking1)
                                .header("Authorization", "Bearer " + prov2Token))
                        .andReturn().getResponse().getStatus();
            });
            ready.await();
            start.countDown();
            List<Integer> statuses = List.of(f1.get(), f2.get());
            assertThat(statuses).containsExactlyInAnyOrder(200, 409);
        } finally {
            pool.shutdownNow();
        }

        // Winning provider now sees full address and customer phone; loser still gets 404
        var persisted = bookingRepository.findById(booking1).orElseThrow();
        String winnerToken = persisted.getProviderUserId().equals(prov1User) ? prov1Token : prov2Token;
        String loserToken = persisted.getProviderUserId().equals(prov1User) ? prov2Token : prov1Token;

        mockMvc.perform(get("/api/bookings/{id}", booking1)
                        .header("Authorization", "Bearer " + winnerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.addressSnapshot.line1").value("12 RS Puram"))
                .andExpect(jsonPath("$.customerPhone").value("9000000001"));

        mockMvc.perform(get("/api/bookings/{id}", booking1)
                        .header("Authorization", "Bearer " + loserToken))
                .andExpect(status().isNotFound());

        // Overlapping booking accept by winner rejected with 409
        Instant overlappingSlot = slot1.plus(30, ChronoUnit.MINUTES);
        MvcResult create2 = mockMvc.perform(post("/api/bookings")
                        .header("Authorization", "Bearer " + custToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new CreateBookingRequest(serviceId, overlappingSlot, addressId, "Hall AC service"))))
                .andExpect(status().isCreated())
                .andReturn();
        UUID booking2 = UUID.fromString(objectMapper.readTree(create2.getResponse().getContentAsString()).get("id").asText());

        mockMvc.perform(post("/api/provider/bookings/{id}/accept", booking2)
                        .header("Authorization", "Bearer " + winnerToken))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.error").value("PROVIDER_SCHEDULE_CONFLICT"));
    }

    @Test
    void statusTransitionsOtpVerificationRejectAndExpiryFlow() throws Exception {
        UUID customerId = UUID.randomUUID();
        UUID serviceId = UUID.randomUUID();
        UUID addressId = UUID.randomUUID();
        UUID provUser = UUID.randomUUID();
        UUID provProfile = UUID.randomUUID();

        String custToken = issueToken(customerId, "CUSTOMER", "Divya Menon");
        String provToken = issueToken(provUser, "PROVIDER", "Karthik");
        String otherProvToken = issueToken(UUID.randomUUID(), "PROVIDER", "Other");

        when(catalogClient.getActiveService(serviceId)).thenReturn(new CatalogClient.CatalogServiceSnapshot(
                serviceId, UUID.randomUUID(), "Plumber", "Tap Repair", "FIXED", new BigDecimal("299.00"), 45, true));
        when(userServiceClient.getOwnedAddress(addressId, customerId)).thenReturn(new AddressSnapshot(
                addressId, "Home", "45 Race Course", null, "Coimbatore", "TN", "641018", null, null));
        when(userServiceClient.getProviderSummary(provUser)).thenReturn(
                new UserServiceClient.InternalProviderSummary(
                        provProfile, provUser, "Karthik Home Care", "Coimbatore", "APPROVED", true, List.of(serviceId)));

        Instant slot = Instant.now().plus(3, ChronoUnit.DAYS).truncatedTo(ChronoUnit.SECONDS);
        MvcResult created = mockMvc.perform(post("/api/bookings")
                        .header("Authorization", "Bearer " + custToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new CreateBookingRequest(serviceId, slot, addressId, "Bathroom tap leaking continuously"))))
                .andExpect(status().isCreated())
                .andReturn();
        JsonNode createdJson = objectMapper.readTree(created.getResponse().getContentAsString());
        UUID bookingId = UUID.fromString(createdJson.get("id").asText());
        String otp = createdJson.get("completionOtp").asText();

        mockMvc.perform(post("/api/provider/bookings/{id}/accept", bookingId)
                        .header("Authorization", "Bearer " + provToken))
                .andExpect(status().isOk());

        // Another provider cannot change status
        mockMvc.perform(post("/api/provider/bookings/{id}/status", bookingId)
                        .header("Authorization", "Bearer " + otherProvToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new UpdateBookingStatusRequest(BookingStatus.PROVIDER_ON_THE_WAY, null, null, null))))
                .andExpect(status().isNotFound());

        // Valid progression: ON_THE_WAY -> IN_PROGRESS
        mockMvc.perform(post("/api/provider/bookings/{id}/status", bookingId)
                        .header("Authorization", "Bearer " + provToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new UpdateBookingStatusRequest(BookingStatus.PROVIDER_ON_THE_WAY, null, null, null))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("PROVIDER_ON_THE_WAY"));

        mockMvc.perform(post("/api/provider/bookings/{id}/status", bookingId)
                        .header("Authorization", "Bearer " + provToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new UpdateBookingStatusRequest(BookingStatus.IN_PROGRESS, null, null, null))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("IN_PROGRESS"));

        // Wrong OTP rejected with 422 and persists failed attempt counter
        mockMvc.perform(post("/api/provider/bookings/{id}/status", bookingId)
                        .header("Authorization", "Bearer " + provToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new UpdateBookingStatusRequest(BookingStatus.COMPLETED, "000000", null, null))))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.error").value("INVALID_OTP"));
        assertThat(bookingRepository.findById(bookingId).orElseThrow().getOtpFailedAttempts()).isEqualTo(1);

        // Correct OTP completes booking
        mockMvc.perform(post("/api/provider/bookings/{id}/status", bookingId)
                        .header("Authorization", "Bearer " + provToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new UpdateBookingStatusRequest(BookingStatus.COMPLETED, otp, null, null))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("COMPLETED"))
                .andExpect(jsonPath("$.finalPrice").value(299.00))
                .andExpect(jsonPath("$.history.length()").value(5));

        // Recent customers shows Divya Menon without address/phone
        mockMvc.perform(get("/api/provider/bookings/recent-customers")
                        .header("Authorization", "Bearer " + provToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].customerName").value("Divya Menon"))
                .andExpect(jsonPath("$.content[0].city").value("Coimbatore"))
                .andExpect(jsonPath("$.content[0].completedJobsCount").value(1));

        // Reject + expiry check on second booking
        MvcResult createdForExpiry = mockMvc.perform(post("/api/bookings")
                        .header("Authorization", "Bearer " + custToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new CreateBookingRequest(serviceId, slot.plus(1, ChronoUnit.DAYS), addressId, "Kitchen tap drip"))))
                .andExpect(status().isCreated())
                .andReturn();
        UUID expiryId = UUID.fromString(objectMapper.readTree(createdForExpiry.getResponse().getContentAsString()).get("id").asText());

        mockMvc.perform(post("/api/provider/bookings/{id}/reject", expiryId)
                        .header("Authorization", "Bearer " + provToken))
                .andExpect(status().isNoContent());

        mockMvc.perform(get("/api/provider/bookings/requests")
                        .header("Authorization", "Bearer " + provToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(0));

        jdbcTemplate.update(
                "UPDATE booking.bookings SET created_at = ? WHERE id = ?",
                Timestamp.from(Instant.now().minus(120, ChronoUnit.MINUTES)),
                expiryId);
        int expired = providerBookingService.expireStaleRequests();
        assertThat(expired).isEqualTo(1);
        assertThat(bookingRepository.findById(expiryId).orElseThrow().getStatus()).isEqualTo(BookingStatus.EXPIRED);
    }
}
