package com.homeserve.user.dto;

import com.homeserve.user.entity.ProviderProfile;
import com.homeserve.user.entity.VerificationStatus;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record AdminProviderDetailResponse(
        UUID id,
        UUID userId,
        String displayName,
        String bio,
        int experienceYears,
        String city,
        int serviceRadiusKm,
        VerificationStatus verificationStatus,
        UUID reviewedBy,
        Instant reviewedAt,
        String reviewRemarks,
        BigDecimal ratingAvg,
        int ratingCount,
        boolean online,
        List<ProviderServiceDto> services,
        List<ProviderDocumentDto> documents,
        List<ProviderAvailabilitySlotDto> availability,
        List<ProviderVerificationEventDto> verificationHistory,
        Instant createdAt,
        Instant updatedAt
) {
    public static AdminProviderDetailResponse from(
            ProviderProfile profile,
            List<ProviderServiceDto> services,
            List<ProviderDocumentDto> documents,
            List<ProviderAvailabilitySlotDto> availability,
            List<ProviderVerificationEventDto> verificationHistory) {
        return new AdminProviderDetailResponse(
                profile.getId(),
                profile.getUserId(),
                profile.getDisplayName(),
                profile.getBio(),
                profile.getExperienceYears(),
                profile.getCity(),
                profile.getServiceRadiusKm(),
                profile.getVerificationStatus(),
                profile.getReviewedBy(),
                profile.getReviewedAt(),
                profile.getReviewRemarks(),
                profile.getRatingAvg(),
                profile.getRatingCount(),
                profile.isOnline(),
                services,
                documents,
                availability,
                verificationHistory,
                profile.getCreatedAt(),
                profile.getUpdatedAt()
        );
    }
}
