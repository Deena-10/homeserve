package com.homeserve.auth.service;

import com.homeserve.auth.dto.ChangePasswordRequest;
import com.homeserve.auth.dto.LoginRequest;
import com.homeserve.auth.dto.RegisterRequest;
import com.homeserve.auth.entity.AccountStatus;
import com.homeserve.auth.entity.AuthUser;
import com.homeserve.auth.entity.RefreshToken;
import com.homeserve.auth.entity.Role;
import com.homeserve.auth.exception.ApiException;
import com.homeserve.auth.repository.AuthUserRepository;
import com.homeserve.auth.repository.RefreshTokenRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AuthServiceTest {

    @Mock
    private AuthUserRepository authUserRepository;

    @Mock
    private RefreshTokenRepository refreshTokenRepository;

    @Mock
    private RefreshTokenRevocationService refreshTokenRevocationService;

    @Mock
    private JwtService jwtService;

    private final PasswordEncoder passwordEncoder = new BCryptPasswordEncoder();

    private AuthService createService() {
        return new AuthService(
                authUserRepository,
                refreshTokenRepository,
                refreshTokenRevocationService,
                passwordEncoder,
                jwtService);
    }

    @Test
    void registerRejectsAdminSelfRegistration() {
        AuthService service = createService();
        RegisterRequest request = new RegisterRequest("Admin", "a@example.com", "9876543210", "Password123", Role.ADMIN);

        assertThatThrownBy(() -> service.register(request))
                .isInstanceOf(ApiException.class)
                .satisfies(ex -> assertThat(((ApiException) ex).getStatus()).isEqualTo(HttpStatus.BAD_REQUEST));
    }

    @Test
    void registerNormalizesEmailAndHashesPassword() {
        AuthService service = createService();
        when(authUserRepository.existsByEmailIgnoreCase("alice@example.com")).thenReturn(false);
        when(authUserRepository.existsByPhone("9876543210")).thenReturn(false);
        when(authUserRepository.save(any(AuthUser.class))).thenAnswer(inv -> {
            AuthUser u = inv.getArgument(0);
            u.setId(UUID.randomUUID());
            return u;
        });
        when(jwtService.generateAccessToken(any())).thenReturn("jwt-token");
        when(jwtService.generateRawRefreshToken()).thenReturn("raw-refresh");
        when(jwtService.hashToken("raw-refresh")).thenReturn("hashed-refresh");
        when(jwtService.calculateRefreshExpiry()).thenReturn(Instant.now().plusSeconds(3600));
        when(jwtService.getAccessTtlSeconds()).thenReturn(900L);
        when(refreshTokenRepository.save(any(RefreshToken.class))).thenAnswer(inv -> inv.getArgument(0));

        var response = service.register(
                new RegisterRequest("  Alice  ", "  Alice@Example.COM ", " 9876543210 ", "SecretPass1", Role.CUSTOMER));

        ArgumentCaptor<AuthUser> userCaptor = ArgumentCaptor.forClass(AuthUser.class);
        verify(authUserRepository).save(userCaptor.capture());
        AuthUser saved = userCaptor.getValue();
        assertThat(saved.getEmail()).isEqualTo("alice@example.com");
        assertThat(saved.getName()).isEqualTo("Alice");
        assertThat(passwordEncoder.matches("SecretPass1", saved.getPasswordHash())).isTrue();
        assertThat(response.accessToken()).isEqualTo("jwt-token");
    }

    @Test
    void unknownEmailAndWrongPasswordReturnSameGenericMessage() {
        AuthService service = createService();
        when(authUserRepository.findByEmailIgnoreCase("missing@example.com")).thenReturn(Optional.empty());

        AuthUser existing = new AuthUser();
        existing.setId(UUID.randomUUID());
        existing.setEmail("user@example.com");
        existing.setPasswordHash(passwordEncoder.encode("CorrectPass1"));
        existing.setStatus(AccountStatus.ACTIVE);
        when(authUserRepository.findByEmailIgnoreCase("user@example.com")).thenReturn(Optional.of(existing));

        assertThatThrownBy(() -> service.login(new LoginRequest("missing@example.com", "AnyPass123")))
                .isInstanceOf(ApiException.class)
                .satisfies(ex -> {
                    ApiException apiEx = (ApiException) ex;
                    assertThat(apiEx.getStatus()).isEqualTo(HttpStatus.UNAUTHORIZED);
                    assertThat(apiEx.getMessage()).isEqualTo("Invalid email or password");
                });

        assertThatThrownBy(() -> service.login(new LoginRequest("user@example.com", "WrongPass123")))
                .isInstanceOf(ApiException.class)
                .satisfies(ex -> {
                    ApiException apiEx = (ApiException) ex;
                    assertThat(apiEx.getStatus()).isEqualTo(HttpStatus.UNAUTHORIZED);
                    assertThat(apiEx.getMessage()).isEqualTo("Invalid email or password");
                });
    }

    @Test
    void changePasswordRejectsWrongCurrentPassword() {
        AuthService service = createService();
        UUID userId = UUID.randomUUID();
        AuthUser user = new AuthUser();
        user.setId(userId);
        user.setPasswordHash(passwordEncoder.encode("Current123"));
        user.setStatus(AccountStatus.ACTIVE);
        when(authUserRepository.findById(userId)).thenReturn(Optional.of(user));

        assertThatThrownBy(() -> service.changePassword(userId, new ChangePasswordRequest("Wrong123", "NewPass123")))
                .isInstanceOf(ApiException.class)
                .satisfies(ex -> assertThat(((ApiException) ex).getStatus()).isEqualTo(HttpStatus.UNAUTHORIZED));
    }
}
