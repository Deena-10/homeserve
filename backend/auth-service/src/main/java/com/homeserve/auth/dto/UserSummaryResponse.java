package com.homeserve.auth.dto;

import com.homeserve.auth.entity.AccountStatus;
import com.homeserve.auth.entity.Role;

import java.time.Instant;
import java.util.UUID;

public record UserSummaryResponse(
        UUID id,
        String name,
        String email,
        String phone,
        Role role,
        AccountStatus status,
        String statusReason,
        boolean emailVerified,
        Instant createdAt
) {
}
