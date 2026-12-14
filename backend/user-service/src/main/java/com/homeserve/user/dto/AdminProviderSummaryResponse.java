package com.homeserve.user.dto;

import com.homeserve.user.entity.ProviderProfile;
import com.homeserve.user.entity.VerificationStatus;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

public record AdminProviderSummaryResponse(
        UUID id,
        String displayName,
        String city,
        int experienceYears,
        VerificationStatus verificationStatus,
        boolean online,
        BigDecimal ratingAvg,
        int ratingCount,
        Instant createdAt,
        Instant updatedAt
) {
    public static AdminProviderSummaryResponse from(ProviderProfile profile) {
        return new AdminProviderSummaryResponse(
                profile.getId(),
                profile.getDisplayName(),
                profile.getCity(),
                profile.getExperienceYears(),
                profile.getVerificationStatus(),
                profile.isOnline(),
                profile.getRatingAvg(),
                profile.getRatingCount(),
                profile.getCreatedAt(),
                profile.getUpdatedAt()
        );
    }
}
