package com.homeserve.user.dto;

import com.homeserve.user.entity.ProviderProfile;
import com.homeserve.user.entity.VerificationStatus;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record ProviderProfileResponse(
        UUID id,
        String displayName,
        String bio,
        int experienceYears,
        String city,
        int serviceRadiusKm,
        Double latitude,
        Double longitude,
        VerificationStatus verificationStatus,
        String reviewRemarks,
        String latestRejectionRemarks,
        boolean canResubmit,
        Instant reviewedAt,
        BigDecimal ratingAvg,
        int ratingCount,
        boolean online,
        List<ProviderServiceDto> services,
        List<ProviderDocumentDto> documents,
        List<ProviderAvailabilitySlotDto> availability,
        Instant createdAt,
        Instant updatedAt
) {
    public static ProviderProfileResponse from(
            ProviderProfile profile,
            String latestRejectionRemarks,
            List<ProviderServiceDto> services,
            List<ProviderDocumentDto> documents,
            List<ProviderAvailabilitySlotDto> availability) {
        return new ProviderProfileResponse(
                profile.getId(),
                profile.getDisplayName(),
                profile.getBio(),
                profile.getExperienceYears(),
                profile.getCity(),
                profile.getServiceRadiusKm(),
                profile.getLatitude(),
                profile.getLongitude(),
                profile.getVerificationStatus(),
                profile.getReviewRemarks(),
                latestRejectionRemarks,
                profile.getVerificationStatus() == VerificationStatus.REJECTED,
                profile.getReviewedAt(),
                profile.getRatingAvg(),
                profile.getRatingCount(),
                profile.isOnline(),
                services,
                documents,
                availability,
                profile.getCreatedAt(),
                profile.getUpdatedAt()
        );
    }
}
