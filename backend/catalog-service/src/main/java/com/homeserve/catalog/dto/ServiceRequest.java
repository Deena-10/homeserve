package com.homeserve.catalog.dto;

import com.homeserve.catalog.entity.PricingType;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.util.UUID;

public record ServiceRequest(
        @NotNull(message = "Category ID is required")
        UUID categoryId,

        @NotBlank(message = "Service name is required")
        @Size(min = 2, max = 150, message = "Service name must be between 2 and 150 characters")
        String name,

        @Size(max = 1000, message = "Description must be at most 1000 characters")
        String description,

        @NotNull(message = "Pricing type is required")
        PricingType pricingType,

        @NotNull(message = "Base price is required")
        @DecimalMin(value = "0.00", message = "Base price must be non-negative")
        BigDecimal basePrice,

        @Size(max = 50, message = "Unit must be at most 50 characters")
        String unit,

        @Positive(message = "Duration minutes must be greater than 0")
        Integer durationMinutes,

        Boolean active
) {
    public ServiceRequest {
        name = name == null ? null : name.trim();
        description = description == null || description.isBlank() ? null : description.trim();
        unit = unit == null || unit.isBlank() ? null : unit.trim();
    }
}
