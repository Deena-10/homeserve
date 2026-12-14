package com.homeserve.user.dto;

import com.homeserve.user.entity.ProviderProfile;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

public record PublicProviderDetailResponse(
        UUID id,
        String displayName,
        String bio,
        int experienceYears,
        String city,
        int serviceRadiusKm,
        BigDecimal ratingAvg,
        int ratingCount,
        boolean online,
        List<ProviderServiceDto> services,
        List<ProviderAvailabilitySlotDto> availability
) {
    public static PublicProviderDetailResponse from(
            ProviderProfile profile,
            List<ProviderServiceDto> services,
            List<ProviderAvailabilitySlotDto> availability) {
        return new PublicProviderDetailResponse(
                profile.getId(),
                profile.getDisplayName(),
                profile.getBio(),
                profile.getExperienceYears(),
                profile.getCity(),
                profile.getServiceRadiusKm(),
                profile.getRatingAvg(),
                profile.getRatingCount(),
                profile.isOnline(),
                services,
                availability
        );
    }
}
