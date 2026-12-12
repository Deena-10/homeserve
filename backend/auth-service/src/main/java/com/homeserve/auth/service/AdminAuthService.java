package com.homeserve.auth.service;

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
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Locale;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class AdminAuthService {

    private final AuthUserRepository authUserRepository;
    private final RefreshTokenRepository refreshTokenRepository;

    @Transactional(readOnly = true)
    public PageResponse<UserSummaryResponse> listUsers(Role role, AccountStatus status, String q, Pageable pageable) {
        String normalizedQuery = (q == null || q.isBlank()) ? null : "%" + q.trim().toLowerCase(Locale.ROOT) + "%";
        Page<UserSummaryResponse> page = authUserRepository.searchUsers(role, status, normalizedQuery, pageable)
                .map(AuthService::toSummary);
        return PageResponse.from(page);
    }

    @Transactional
    public UserSummaryResponse updateUserStatus(UUID id, UpdateUserStatusRequest request) {
        AuthUser user = authUserRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "User not found"));

        user.setStatus(request.status());
        AuthUser saved = authUserRepository.save(user);
        if (request.status() == AccountStatus.BLOCKED) {
            refreshTokenRepository.revokeAllActiveByUserId(id);
        }
        return AuthService.toSummary(saved);
    }
}
