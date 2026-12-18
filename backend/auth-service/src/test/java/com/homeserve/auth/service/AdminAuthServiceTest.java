package com.homeserve.auth.service;

import com.homeserve.auth.dto.AdminAuthStatsResponse;
import com.homeserve.auth.dto.UpdateUserStatusRequest;
import com.homeserve.auth.dto.UserSummaryResponse;
import com.homeserve.auth.entity.AccountStatus;
import com.homeserve.auth.entity.AuthUser;
import com.homeserve.auth.entity.Role;
import com.homeserve.auth.exception.ApiException;
import com.homeserve.auth.repository.AuthUserRepository;
import com.homeserve.auth.repository.RefreshTokenRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;

import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AdminAuthServiceTest {

    @Mock
    private AuthUserRepository authUserRepository;

    @Mock
    private RefreshTokenRepository refreshTokenRepository;

    @InjectMocks
    private AdminAuthService adminAuthService;

    @Test
    void rejectsBlockingOwnAccount() {
        UUID adminId = UUID.randomUUID();
        AuthUser admin = user(adminId, Role.ADMIN, AccountStatus.ACTIVE);
        when(authUserRepository.findById(adminId)).thenReturn(Optional.of(admin));

        assertThatThrownBy(() -> adminAuthService.updateUserStatus(
                adminId, adminId, new UpdateUserStatusRequest(AccountStatus.BLOCKED, "test")))
                .isInstanceOf(ApiException.class)
                .satisfies(ex -> {
                    ApiException api = (ApiException) ex;
                    assertThat(api.getStatus()).isEqualTo(HttpStatus.CONFLICT);
                    assertThat(api.getErrorCode()).isEqualTo("CANNOT_BLOCK_SELF");
                });
        verify(authUserRepository, never()).save(any());
    }

    @Test
    void rejectsBlockingAnotherAdminAccount() {
        UUID actorId = UUID.randomUUID();
        UUID targetAdminId = UUID.randomUUID();
        AuthUser targetAdmin = user(targetAdminId, Role.ADMIN, AccountStatus.ACTIVE);
        when(authUserRepository.findById(targetAdminId)).thenReturn(Optional.of(targetAdmin));

        assertThatThrownBy(() -> adminAuthService.updateUserStatus(
                targetAdminId, actorId, new UpdateUserStatusRequest(AccountStatus.BLOCKED, "policy")))
                .isInstanceOf(ApiException.class)
                .satisfies(ex -> {
                    ApiException api = (ApiException) ex;
                    assertThat(api.getStatus()).isEqualTo(HttpStatus.CONFLICT);
                    assertThat(api.getErrorCode()).isEqualTo("CANNOT_BLOCK_ADMIN");
                });
        verify(authUserRepository, never()).save(any());
    }

    @Test
    void blocksCustomerWithReasonAndRevokesRefreshTokens() {
        UUID actorId = UUID.randomUUID();
        UUID customerId = UUID.randomUUID();
        AuthUser customer = user(customerId, Role.CUSTOMER, AccountStatus.ACTIVE);
        when(authUserRepository.findById(customerId)).thenReturn(Optional.of(customer));
        when(authUserRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        UserSummaryResponse response = adminAuthService.updateUserStatus(
                customerId, actorId, new UpdateUserStatusRequest(AccountStatus.BLOCKED, "  Abusive behavior  "));

        assertThat(response.status()).isEqualTo(AccountStatus.BLOCKED);
        assertThat(response.statusReason()).isEqualTo("Abusive behavior");
        verify(refreshTokenRepository).revokeAllActiveByUserId(customerId);
    }

    @Test
    void computesStatsByRoleAndStatus() {
        when(authUserRepository.count()).thenReturn(5L);
        when(authUserRepository.countByRole(Role.CUSTOMER)).thenReturn(3L);
        when(authUserRepository.countByRole(Role.PROVIDER)).thenReturn(1L);
        when(authUserRepository.countByRole(Role.ADMIN)).thenReturn(1L);
        when(authUserRepository.countByStatus(AccountStatus.ACTIVE)).thenReturn(4L);
        when(authUserRepository.countByStatus(AccountStatus.BLOCKED)).thenReturn(1L);

        AdminAuthStatsResponse stats = adminAuthService.getStats();

        assertThat(stats.totalUsers()).isEqualTo(5L);
        assertThat(stats.byRole()).containsEntry("CUSTOMER", 3L).containsEntry("PROVIDER", 1L).containsEntry("ADMIN", 1L);
        assertThat(stats.byStatus()).containsEntry("ACTIVE", 4L).containsEntry("BLOCKED", 1L);
    }

    private AuthUser user(UUID id, Role role, AccountStatus status) {
        AuthUser u = new AuthUser();
        u.setId(id);
        u.setName("User");
        u.setEmail("user@example.com");
        u.setRole(role);
        u.setStatus(status);
        u.setPasswordHash("hash");
        return u;
    }
}
