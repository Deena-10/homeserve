package com.homeserve.auth;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.homeserve.auth.config.AdminSeedProperties;
import com.homeserve.auth.dto.ChangePasswordRequest;
import com.homeserve.auth.dto.LoginRequest;
import com.homeserve.auth.dto.LogoutRequest;
import com.homeserve.auth.dto.RefreshRequest;
import com.homeserve.auth.dto.RegisterRequest;
import com.homeserve.auth.dto.UpdateUserStatusRequest;
import com.homeserve.auth.entity.AccountStatus;
import com.homeserve.auth.entity.Role;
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

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
class AuthIntegrationTests {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:17-alpine");

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private AdminSeedProperties adminSeedProperties;

    @Value("${app.internal-api-key}")
    private String internalApiKey;

    @Test
    void registerLoginRefreshRotationReuseRejectionAndAdminBlockFlow() throws Exception {
        RegisterRequest registerReq = new RegisterRequest(
                "Ravi Kumar",
                "  Ravi.Kumar@Example.COM ",
                "9876543211",
                "StrongPass123",
                Role.CUSTOMER);

        MvcResult regResult = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(registerReq)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.accessToken").isNotEmpty())
                .andExpect(jsonPath("$.refreshToken").isNotEmpty())
                .andExpect(jsonPath("$.user.email").value("ravi.kumar@example.com"))
                .andExpect(jsonPath("$.user.role").value("CUSTOMER"))
                .andReturn();

        JsonNode regJson = objectMapper.readTree(regResult.getResponse().getContentAsString());
        String userId = regJson.get("user").get("id").asText();
        String customerAccess = regJson.get("accessToken").asText();
        String refresh1 = regJson.get("refreshToken").asText();

        // Duplicate email (case-insensitive) rejected with 409
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new RegisterRequest(
                                "Other", "ravi.kumar@example.com", "9876543212", "StrongPass123", Role.CUSTOMER))))
                .andExpect(status().isConflict());

        // ADMIN self-registration rejected with 400
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new RegisterRequest(
                                "Hack Admin", "hack@example.com", "9876543213", "StrongPass123", Role.ADMIN))))
                .andExpect(status().isBadRequest());

        // Wrong password and unknown email return same 401 message
        MvcResult wrongPw = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new LoginRequest("ravi.kumar@example.com", "WrongPass123"))))
                .andExpect(status().isUnauthorized())
                .andReturn();
        MvcResult unknownEmail = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new LoginRequest("nobody@example.com", "WrongPass123"))))
                .andExpect(status().isUnauthorized())
                .andReturn();
        assertThat(objectMapper.readTree(wrongPw.getResponse().getContentAsString()).get("message").asText())
                .isEqualTo(objectMapper.readTree(unknownEmail.getResponse().getContentAsString()).get("message").asText());

        // Refresh rotation succeeds
        MvcResult refreshResult = mockMvc.perform(post("/api/auth/refresh")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new RefreshRequest(refresh1))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accessToken").isNotEmpty())
                .andExpect(jsonPath("$.refreshToken").isNotEmpty())
                .andReturn();
        String refresh2 = objectMapper.readTree(refreshResult.getResponse().getContentAsString())
                .get("refreshToken").asText();
        assertThat(refresh2).isNotEqualTo(refresh1);

        // Reuse of revoked refresh1 is rejected AND invalidates refresh2
        mockMvc.perform(post("/api/auth/refresh")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new RefreshRequest(refresh1))))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.error").value("REFRESH_TOKEN_REUSED"));

        mockMvc.perform(post("/api/auth/refresh")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new RefreshRequest(refresh2))))
                .andExpect(status().isUnauthorized());

        // Customer token rejected on admin endpoint with 403
        mockMvc.perform(get("/api/admin/auth/users")
                        .header("Authorization", "Bearer " + customerAccess))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.error").value("FORBIDDEN"));

        // Seeded admin can log in
        MvcResult adminLogin = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new LoginRequest(
                                adminSeedProperties.email(), adminSeedProperties.password()))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.role").value("ADMIN"))
                .andReturn();
        String adminAccess = objectMapper.readTree(adminLogin.getResponse().getContentAsString())
                .get("accessToken").asText();
        String adminId = objectMapper.readTree(adminLogin.getResponse().getContentAsString())
                .get("user").get("id").asText();

        // Admin cannot block themselves
        mockMvc.perform(patch("/api/admin/auth/users/" + adminId + "/status")
                        .header("Authorization", "Bearer " + adminAccess)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new UpdateUserStatusRequest(AccountStatus.BLOCKED, "self"))))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.error").value("CANNOT_BLOCK_SELF"));

        // Admin stats check and role protection
        mockMvc.perform(get("/api/admin/auth/stats"))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/admin/auth/stats")
                        .header("Authorization", "Bearer " + customerAccess))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/admin/auth/stats")
                        .header("Authorization", "Bearer " + adminAccess))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalUsers").isNumber())
                .andExpect(jsonPath("$.byRole.CUSTOMER").isNumber())
                .andExpect(jsonPath("$.byStatus.ACTIVE").isNumber());

        // Admin can list users and block the customer
        mockMvc.perform(get("/api/admin/auth/users")
                        .header("Authorization", "Bearer " + adminAccess))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content").isArray());

        // Fresh login for customer before blocking to grab an active refresh token
        MvcResult custLogin = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new LoginRequest("ravi.kumar@example.com", "StrongPass123"))))
                .andExpect(status().isOk())
                .andReturn();
        String custRefreshBeforeBlock = objectMapper.readTree(custLogin.getResponse().getContentAsString())
                .get("refreshToken").asText();

        mockMvc.perform(patch("/api/admin/auth/users/" + userId + "/status")
                        .header("Authorization", "Bearer " + adminAccess)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new UpdateUserStatusRequest(AccountStatus.BLOCKED, "Fraud report"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("BLOCKED"))
                .andExpect(jsonPath("$.statusReason").value("Fraud report"));

        // Blocked user cannot log in or refresh
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new LoginRequest("ravi.kumar@example.com", "StrongPass123"))))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.error").value("ACCOUNT_BLOCKED"));

        mockMvc.perform(post("/api/auth/refresh")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new RefreshRequest(custRefreshBeforeBlock))))
                .andExpect(status().isUnauthorized());

        // Internal path rejects user JWT and accepts only valid internal API key
        mockMvc.perform(get("/internal/anything")
                        .header("Authorization", "Bearer " + adminAccess))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/internal/anything")
                        .header("X-Internal-Api-Key", "wrong-key"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/internal/users/{id}", userId)
                        .header("X-Internal-Api-Key", internalApiKey))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Ravi Kumar"))
                .andExpect(jsonPath("$.phone").value("9876543211"));
    }

    @Test
    void changePasswordAndLogoutWorkForActiveProvider() throws Exception {
        MvcResult reg = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new RegisterRequest(
                                "Suresh", "suresh@example.com", "9876543220", "InitialPass1", Role.PROVIDER))))
                .andExpect(status().isCreated())
                .andReturn();
        JsonNode json = objectMapper.readTree(reg.getResponse().getContentAsString());
        String access = json.get("accessToken").asText();
        String refresh = json.get("refreshToken").asText();

        mockMvc.perform(post("/api/auth/change-password")
                        .header("Authorization", "Bearer " + access)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new ChangePasswordRequest("InitialPass1", "UpdatedPass2"))))
                .andExpect(status().isNoContent());

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new LoginRequest("suresh@example.com", "UpdatedPass2"))))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/auth/logout")
                        .header("Authorization", "Bearer " + access)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new LogoutRequest(refresh))))
                .andExpect(status().isNoContent());

        mockMvc.perform(post("/api/auth/refresh")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new RefreshRequest(refresh))))
                .andExpect(status().isUnauthorized());
    }
}
