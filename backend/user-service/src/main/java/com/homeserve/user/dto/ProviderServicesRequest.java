package com.homeserve.user.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

public record ProviderServicesRequest(
        @NotNull(message = "Services list is required")
        @Size(max = 50, message = "At most 50 services can be configured")
        List<@Valid ServiceItem> items
) {
    public record ServiceItem(
            @NotNull(message = "Service ID is required")
            UUID serviceId,

            @DecimalMin(value = "0.00", message = "Custom price must be non-negative")
            BigDecimal customPrice
    ) {
    }
}
