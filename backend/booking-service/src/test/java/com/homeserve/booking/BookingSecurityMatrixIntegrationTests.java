package com.homeserve.booking;

import com.homeserve.booking.client.AuthServiceClient;
import com.homeserve.booking.client.CatalogClient;
import com.homeserve.booking.client.UserServiceClient;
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
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
class BookingSecurityMatrixIntegrationTests {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:17-alpine");

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private CatalogClient catalogClient;

    @MockitoBean
    private UserServiceClient userServiceClient;

    @MockitoBean
    private AuthServiceClient authServiceClient;

    @Value("${app.jwt.secret}")
    private String jwtSecret;

    @Test
    void enforcesRoleMatrixAndStandardErrorsAcrossAllEndpoints() throws Exception {
        String cust = token(UUID.randomUUID(), "CUSTOMER");
        String prov = token(UUID.randomUUID(), "PROVIDER");
        String admin = token(UUID.randomUUID(), "ADMIN");
        UUID bookingId = UUID.randomUUID();
        UUID imageId = UUID.randomUUID();

        // Customer booking creation and photo deletion: anonymous 401, PROVIDER/ADMIN 403
        mockMvc.perform(post("/api/bookings").contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isUnauthorized());
        for (String tk : new String[] { prov, admin }) {
            mockMvc.perform(post("/api/bookings").header("Authorization", "Bearer " + tk)
                            .contentType(MediaType.APPLICATION_JSON).content("{}"))
                    .andExpect(status().isForbidden());
            mockMvc.perform(delete("/api/bookings/" + bookingId + "/images/" + imageId)
                            .header("Authorization", "Bearer " + tk))
                    .andExpect(status().isForbidden());
            mockMvc.perform(post("/api/bookings/" + bookingId + "/review")
                            .header("Authorization", "Bearer " + tk)
                            .contentType(MediaType.APPLICATION_JSON).content("{\"rating\":5}"))
                    .andExpect(status().isForbidden());
        }

        // /api/bookings/my: anonymous 401, ADMIN 403, CUSTOMER/PROVIDER 200
        mockMvc.perform(get("/api/bookings/my")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/bookings/my").header("Authorization", "Bearer " + admin))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/bookings/my").header("Authorization", "Bearer " + cust)).andExpect(status().isOk());
        mockMvc.perform(get("/api/bookings/my").header("Authorization", "Bearer " + prov)).andExpect(status().isOk());

        // Method not allowed & unsupported media & unmapped route return standard JSON errors
        mockMvc.perform(delete("/api/bookings/my").header("Authorization", "Bearer " + cust))
                .andExpect(status().isMethodNotAllowed())
                .andExpect(jsonPath("$.status").value(405))
                .andExpect(jsonPath("$.error").value("METHOD_NOT_ALLOWED"));
        mockMvc.perform(post("/api/bookings").header("Authorization", "Bearer " + cust)
                        .contentType(MediaType.TEXT_PLAIN).content("bad"))
                .andExpect(status().isUnsupportedMediaType())
                .andExpect(jsonPath("$.status").value(415));
        mockMvc.perform(get("/api/bookings/unknown/extra/path").header("Authorization", "Bearer " + cust))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404));

        // Participant detail/invoice/review role checks
        mockMvc.perform(get("/api/bookings/" + bookingId)).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/bookings/" + bookingId + "/invoice").header("Authorization", "Bearer " + admin))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/bookings/" + bookingId + "/review").header("Authorization", "Bearer " + admin))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/bookings/" + bookingId + "/cancel")
                        .header("Authorization", "Bearer " + admin)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"reason\":\"test\"}"))
                .andExpect(status().isForbidden());

        // Provider endpoints: anonymous 401, CUSTOMER/ADMIN 403
        String[] providerGets = {
                "/api/provider/bookings/requests",
                "/api/provider/bookings/recent-customers",
                "/api/provider/reviews",
                "/api/provider/earnings"
        };
        for (String path : providerGets) {
            mockMvc.perform(get(path)).andExpect(status().isUnauthorized());
            mockMvc.perform(get(path).header("Authorization", "Bearer " + cust)).andExpect(status().isForbidden());
            mockMvc.perform(get(path).header("Authorization", "Bearer " + admin)).andExpect(status().isForbidden());
        }
        mockMvc.perform(post("/api/provider/bookings/" + bookingId + "/accept")
                        .header("Authorization", "Bearer " + cust))
                .andExpect(status().isForbidden());

        // Admin endpoints: anonymous 401, CUSTOMER/PROVIDER 403, ADMIN permitted
        for (String path : new String[] { "/api/admin/bookings", "/api/admin/bookings/" + bookingId, "/api/admin/stats/bookings" }) {
            mockMvc.perform(get(path)).andExpect(status().isUnauthorized());
            mockMvc.perform(get(path).header("Authorization", "Bearer " + cust)).andExpect(status().isForbidden());
            mockMvc.perform(get(path).header("Authorization", "Bearer " + prov)).andExpect(status().isForbidden());
        }
        mockMvc.perform(patch("/api/admin/bookings/" + bookingId + "/assign")
                        .header("Authorization", "Bearer " + prov)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"providerId\":\"" + UUID.randomUUID() + "\",\"reason\":\"test\"}"))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/admin/bookings").header("Authorization", "Bearer " + admin)).andExpect(status().isOk());
        mockMvc.perform(get("/api/admin/stats/bookings").header("Authorization", "Bearer " + admin)).andExpect(status().isOk());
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
