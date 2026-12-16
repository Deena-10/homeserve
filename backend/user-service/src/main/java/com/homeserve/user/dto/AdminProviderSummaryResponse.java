package com.homeserve.user.dto;

import com.homeserve.user.entity.ProviderProfile;
import com.homeserve.user.entity.VerificationStatus;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record AdminProviderSummaryResponse(
        UUID id,
        String displayName,
        String city,
        int experienceYears,
        VerificationStatus verificationStatus,
        boolean resubmitted,
        boolean online,
        BigDecimal ratingAvg,
        int ratingCount,
        List<ProviderServiceDto> services,
        Instant createdAt,
        Instant updatedAt
) {
    public static AdminProviderSummaryResponse from(
            ProviderProfile profile,
            boolean resubmitted,
            List<ProviderServiceDto> services) {
        return new AdminProviderSummaryResponse(
                profile.getId(),
                profile.getDisplayName(),
                profile.getCity(),
                profile.getExperienceYears(),
                profile.getVerificationStatus(),
                resubmitted,
                profile.isOnline(),
                profile.getRatingAvg(),
                profile.getRatingCount(),
                services,
                profile.getCreatedAt(),
                profile.getUpdatedAt()
        );
    }
}
