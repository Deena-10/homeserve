package com.homeserve.user.dto;

import com.homeserve.user.entity.ProviderProfile;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

public record PublicProviderSummaryResponse(
        UUID id,
        String displayName,
        String bio,
        int experienceYears,
        String city,
        int serviceRadiusKm,
        BigDecimal ratingAvg,
        int ratingCount,
        boolean online,
        List<ProviderServiceDto> services
) {
    public static PublicProviderSummaryResponse from(
            ProviderProfile profile,
            List<ProviderServiceDto> services) {
        return new PublicProviderSummaryResponse(
                profile.getId(),
                profile.getDisplayName(),
                profile.getBio(),
                profile.getExperienceYears(),
                profile.getCity(),
                profile.getServiceRadiusKm(),
                profile.getRatingAvg(),
                profile.getRatingCount(),
                profile.isOnline(),
                services
        );
    }
}
