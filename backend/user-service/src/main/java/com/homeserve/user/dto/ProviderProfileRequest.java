package com.homeserve.user.dto;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ProviderProfileRequest(
        @NotBlank(message = "Display name is required")
        @Size(min = 2, max = 120, message = "Display name must be between 2 and 120 characters")
        String displayName,

        @Size(max = 1000, message = "Bio must be at most 1000 characters")
        String bio,

        @Min(value = 0, message = "Experience years must be >= 0")
        @Max(value = 80, message = "Experience years must be <= 80")
        int experienceYears,

        @NotBlank(message = "City is required")
        @Size(min = 2, max = 100, message = "City must be between 2 and 100 characters")
        String city,

        @Min(value = 1, message = "Service radius must be at least 1 km")
        @Max(value = 200, message = "Service radius must be at most 200 km")
        int serviceRadiusKm,

        @DecimalMin(value = "-90.0", message = "Latitude must be >= -90.0")
        @DecimalMax(value = "90.0", message = "Latitude must be <= 90.0")
        Double latitude,

        @DecimalMin(value = "-180.0", message = "Longitude must be >= -180.0")
        @DecimalMax(value = "180.0", message = "Longitude must be <= 180.0")
        Double longitude
) {
    public ProviderProfileRequest {
        displayName = displayName == null ? null : displayName.trim();
        bio = bio == null || bio.isBlank() ? null : bio.trim();
        city = city == null ? null : city.trim();
    }
}
