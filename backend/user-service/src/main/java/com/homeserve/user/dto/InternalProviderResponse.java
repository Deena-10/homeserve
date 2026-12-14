package com.homeserve.user.dto;

import com.homeserve.user.entity.VerificationStatus;

import java.util.List;
import java.util.UUID;

public record InternalProviderResponse(
        UUID id,
        UUID userId,
        String displayName,
        String city,
        VerificationStatus verificationStatus,
        boolean online,
        List<UUID> offeredServiceIds
) {
}
