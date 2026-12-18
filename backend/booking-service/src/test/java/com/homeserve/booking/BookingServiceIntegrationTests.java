package com.homeserve.booking;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.homeserve.booking.client.AuthServiceClient;
import com.homeserve.booking.client.CatalogClient;
import com.homeserve.booking.client.UserServiceClient;
import com.homeserve.booking.dto.CancelBookingRequest;
import com.homeserve.booking.dto.CreateBookingRequest;
import com.homeserve.booking.entity.AddressSnapshot;
import com.homeserve.booking.exception.ApiException;
import com.homeserve.booking.exception.ResourceNotFoundException;
import com.homeserve.booking.repository.BookingRepository;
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
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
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
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
class BookingServiceIntegrationTests {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:17-alpine");

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private BookingRepository bookingRepository;

    @MockitoBean
    private CatalogClient catalogClient;

    @MockitoBean
    private UserServiceClient userServiceClient;

    @MockitoBean
    private AuthServiceClient authServiceClient;

    @Value("${app.jwt.secret}")
    private String jwtSecret;

    private static final byte[] PNG_BYTES = new byte[] {
        (byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x00
    };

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
    void createListDetailOwnershipCancelAndPhotoUploadFlow() throws Exception {
        UUID customer1 = UUID.randomUUID();
        UUID customer2 = UUID.randomUUID();
        UUID serviceId = UUID.randomUUID();
        UUID inactiveServiceId = UUID.randomUUID();
        UUID addressId = UUID.randomUUID();
        UUID otherAddressId = UUID.randomUUID();

        String customer1Token = issueToken(customer1, "CUSTOMER", "Asha Nair");
        String customer2Token = issueToken(customer2, "CUSTOMER", "Vikram Rao");

        CatalogClient.CatalogServiceSnapshot serviceSnapshot = new CatalogClient.CatalogServiceSnapshot(
                serviceId,
                UUID.randomUUID(),
                "AC Repair",
                "AC Gas Refill",
                "FIXED",
                new BigDecimal("1499.00"),
                90,
                true);
        AddressSnapshot addressSnapshot = new AddressSnapshot(
                addressId,
                "Home",
                "12 RS Puram",
                "Near Brookefields",
                "Coimbatore",
                "Tamil Nadu",
                "641002",
                null,
                null);

        when(catalogClient.getActiveService(serviceId)).thenReturn(serviceSnapshot);
        when(catalogClient.getActiveService(inactiveServiceId))
                .thenThrow(new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "SERVICE_INACTIVE", "Inactive"));
        when(userServiceClient.getOwnedAddress(addressId, customer1)).thenReturn(addressSnapshot);
        when(userServiceClient.getOwnedAddress(otherAddressId, customer1))
                .thenThrow(new ResourceNotFoundException("Address not found"));
        when(userServiceClient.getUserSummaryOrNull(customer1))
                .thenReturn(new UserServiceClient.InternalUserSummary(customer1, "Asha Nair", "asha@example.com", "9000000001"));

        Instant futureStart = Instant.now().plus(2, ChronoUnit.DAYS).truncatedTo(ChronoUnit.SECONDS);

        // Past date rejected with 400
        mockMvc.perform(post("/api/bookings")
                        .header("Authorization", "Bearer " + customer1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new CreateBookingRequest(
                                serviceId, Instant.now().minus(1, ChronoUnit.HOURS), addressId, "Broken AC cooling"))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("INVALID_SCHEDULED_START"));

        // More than 60 days ahead rejected with 400
        mockMvc.perform(post("/api/bookings")
                        .header("Authorization", "Bearer " + customer1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new CreateBookingRequest(
                                serviceId, Instant.now().plus(65, ChronoUnit.DAYS), addressId, "Broken AC cooling"))))
                .andExpect(status().isBadRequest());

        // Inactive service rejected with 422
        mockMvc.perform(post("/api/bookings")
                        .header("Authorization", "Bearer " + customer1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new CreateBookingRequest(
                                inactiveServiceId, futureStart, addressId, "Broken AC cooling"))))
                .andExpect(status().isUnprocessableEntity());

        // Foreign address rejected with 404
        mockMvc.perform(post("/api/bookings")
                        .header("Authorization", "Bearer " + customer1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new CreateBookingRequest(
                                serviceId, futureStart, otherAddressId, "Broken AC cooling"))))
                .andExpect(status().isNotFound());

        // Valid booking creation stores snapshots + hashed OTP
        MvcResult createResult = mockMvc.perform(post("/api/bookings")
                        .header("Authorization", "Bearer " + customer1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new CreateBookingRequest(
                                serviceId, futureStart, addressId, "Living room split AC blowing warm air"))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.serviceName").value("AC Gas Refill"))
                .andExpect(jsonPath("$.categoryName").value("AC Repair"))
                .andExpect(jsonPath("$.customerName").value("Asha Nair"))
                .andExpect(jsonPath("$.customerPhone").value("9000000001"))
                .andExpect(jsonPath("$.priceType").value("FIXED"))
                .andExpect(jsonPath("$.estimatedPrice").value(1499.00))
                .andExpect(jsonPath("$.addressSnapshot.city").value("Coimbatore"))
                .andExpect(jsonPath("$.status").value("REQUESTED"))
                .andExpect(jsonPath("$.completionOtp").isNotEmpty())
                .andExpect(jsonPath("$.history[0].toStatus").value("REQUESTED"))
                .andReturn();

        JsonNode createdJson = objectMapper.readTree(createResult.getResponse().getContentAsString());
        UUID bookingId = UUID.fromString(createdJson.get("id").asText());
        String otp = createdJson.get("completionOtp").asText();
        Instant expectedEnd = futureStart.plus(90, ChronoUnit.MINUTES);
        assertThat(Instant.parse(createdJson.get("scheduledEnd").asText())).isEqualTo(expectedEnd);

        var persistedBooking = bookingRepository.findById(bookingId).orElseThrow();
        assertThat(persistedBooking.getCompletionOtpHash()).isNotEqualTo(otp);

        // Customer 2 cannot read customer 1 booking
        mockMvc.perform(get("/api/bookings/{id}", bookingId)
                        .header("Authorization", "Bearer " + customer2Token))
                .andExpect(status().isNotFound());

        // Customer 1 sees booking in paginated list filtered by status
        mockMvc.perform(get("/api/bookings/my?status=REQUESTED&status=ACCEPTED&page=0&size=10")
                        .header("Authorization", "Bearer " + customer1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].id").value(bookingId.toString()));

        // Spoofed file rejected
        MockMultipartFile spoofed = new MockMultipartFile("file", "bad.png", "image/png", "not-a-png".getBytes(StandardCharsets.UTF_8));
        mockMvc.perform(multipart("/api/bookings/{id}/images", bookingId)
                        .file(spoofed)
                        .header("Authorization", "Bearer " + customer1Token))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("INVALID_FILE_TYPE"));

        // Upload up to 5 valid PNGs; 6th returns 422
        String uploadedImageId = null;
        for (int i = 1; i <= 5; i++) {
            MockMultipartFile validPng = new MockMultipartFile("file", "photo-" + i + ".png", "image/png", PNG_BYTES);
            MvcResult imgRes = mockMvc.perform(multipart("/api/bookings/{id}/images", bookingId)
                            .file(validPng)
                            .header("Authorization", "Bearer " + customer1Token))
                    .andExpect(status().isCreated())
                    .andReturn();
            uploadedImageId = objectMapper.readTree(imgRes.getResponse().getContentAsString()).get("id").asText();
        }
        MockMultipartFile extraPng = new MockMultipartFile("file", "photo-6.png", "image/png", PNG_BYTES);
        mockMvc.perform(multipart("/api/bookings/{id}/images", bookingId)
                        .file(extraPng)
                        .header("Authorization", "Bearer " + customer1Token))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.error").value("MAX_BOOKING_IMAGES"));

        // Customer can download image with safe headers; customer2 gets 404
        mockMvc.perform(get("/api/bookings/{id}/images/{imgId}/file", bookingId, uploadedImageId)
                        .header("Authorization", "Bearer " + customer1Token))
                .andExpect(status().isOk())
                .andExpect(header().string("X-Content-Type-Options", "nosniff"))
                .andExpect(header().string(HttpHeaders.CONTENT_DISPOSITION, org.hamcrest.Matchers.containsString("attachment")));
        mockMvc.perform(get("/api/bookings/{id}/images/{imgId}/file", bookingId, uploadedImageId)
                        .header("Authorization", "Bearer " + customer2Token))
                .andExpect(status().isNotFound());

        // Customer 2 cannot delete customer 1's photo; customer 1 deletes one and frees a slot
        mockMvc.perform(delete("/api/bookings/{id}/images/{imgId}", bookingId, uploadedImageId)
                        .header("Authorization", "Bearer " + customer2Token))
                .andExpect(status().isNotFound());
        mockMvc.perform(delete("/api/bookings/{id}/images/{imgId}", bookingId, uploadedImageId)
                        .header("Authorization", "Bearer " + customer1Token))
                .andExpect(status().isNoContent());
        mockMvc.perform(get("/api/bookings/{id}/images/{imgId}/file", bookingId, uploadedImageId)
                        .header("Authorization", "Bearer " + customer1Token))
                .andExpect(status().isNotFound());
        mockMvc.perform(multipart("/api/bookings/{id}/images", bookingId)
                        .file(extraPng)
                        .header("Authorization", "Bearer " + customer1Token))
                .andExpect(status().isCreated());

        // Customer cancels booking with reason
        mockMvc.perform(post("/api/bookings/{id}/cancel", bookingId)
                        .header("Authorization", "Bearer " + customer1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new CancelBookingRequest("Schedule changed"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CANCELLED"))
                .andExpect(jsonPath("$.cancelReason").value("Schedule changed"))
                .andExpect(jsonPath("$.completionOtp").isEmpty())
                .andExpect(jsonPath("$.history.length()").value(2));

        // Cannot delete photo after booking is cancelled -> 409
        mockMvc.perform(delete("/api/bookings/{id}/images/{imgId}", bookingId, uploadedImageId)
                        .header("Authorization", "Bearer " + customer1Token))
                .andExpect(status().isConflict());

        // Cancelling a second time returns 409 CONFLICT
        mockMvc.perform(post("/api/bookings/{id}/cancel", bookingId)
                        .header("Authorization", "Bearer " + customer1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new CancelBookingRequest("Retry"))))
                .andExpect(status().isConflict());
    }
}
