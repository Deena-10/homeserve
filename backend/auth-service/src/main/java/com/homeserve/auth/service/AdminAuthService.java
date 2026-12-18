package com.homeserve.auth.service;

import com.homeserve.auth.dto.AdminAuthStatsResponse;
import com.homeserve.auth.dto.PageResponse;
import com.homeserve.auth.dto.UpdateUserStatusRequest;
import com.homeserve.auth.dto.UserSummaryResponse;
import com.homeserve.auth.entity.AccountStatus;
import com.homeserve.auth.entity.AuthUser;
import com.homeserve.auth.entity.Role;
import com.homeserve.auth.exception.ApiException;
import com.homeserve.auth.repository.AuthUserRepository;
import com.homeserve.auth.repository.RefreshTokenRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class AdminAuthService {

    private static final int MAX_PAGE_SIZE = 100;

    private final AuthUserRepository authUserRepository;
    private final RefreshTokenRepository refreshTokenRepository;

    @Transactional(readOnly = true)
    public PageResponse<UserSummaryResponse> listUsers(Role role, AccountStatus status, String q, Pageable pageable) {
        int safePage = Math.max(pageable.getPageNumber(), 0);
        int safeSize = Math.min(Math.max(pageable.getPageSize(), 1), MAX_PAGE_SIZE);
        Pageable bounded = PageRequest.of(safePage, safeSize, pageable.getSort());
        String normalizedQuery = (q == null || q.isBlank()) ? null : "%" + q.trim().toLowerCase(Locale.ROOT) + "%";
        Page<UserSummaryResponse> page = authUserRepository.searchUsers(role, status, normalizedQuery, bounded)
                .map(AuthService::toSummary);
        return PageResponse.from(page);
    }

    @Transactional
    public UserSummaryResponse updateUserStatus(UUID id, UUID actorId, UpdateUserStatusRequest request) {
        AuthUser user = authUserRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "User not found"));

        if (request.status() == AccountStatus.BLOCKED) {
            if (actorId != null && actorId.equals(id)) {
                throw new ApiException(HttpStatus.CONFLICT, "CANNOT_BLOCK_SELF", "You cannot block your own account");
            }
            if (user.getRole() == Role.ADMIN) {
                throw new ApiException(
                        HttpStatus.CONFLICT,
                        "CANNOT_BLOCK_ADMIN",
                        "Administrator accounts cannot be blocked");
            }
        }

        user.setStatus(request.status());
        String trimmedReason = request.reason() == null ? null : request.reason().trim();
        if (trimmedReason != null && trimmedReason.isEmpty()) {
            trimmedReason = null;
        }
        user.setStatusReason(trimmedReason);

        AuthUser saved = authUserRepository.save(user);
        if (request.status() == AccountStatus.BLOCKED) {
            refreshTokenRepository.revokeAllActiveByUserId(id);
        }
        return AuthService.toSummary(saved);
    }

    @Transactional(readOnly = true)
    public AdminAuthStatsResponse getStats() {
        long totalUsers = authUserRepository.count();
        Map<String, Long> byRole = new LinkedHashMap<>();
        for (Role role : Role.values()) {
            byRole.put(role.name(), authUserRepository.countByRole(role));
        }
        Map<String, Long> byStatus = new LinkedHashMap<>();
        for (AccountStatus status : AccountStatus.values()) {
            byStatus.put(status.name(), authUserRepository.countByStatus(status));
        }
        return new AdminAuthStatsResponse(totalUsers, byRole, byStatus);
    }
}
