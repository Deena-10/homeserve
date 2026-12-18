package com.homeserve.booking.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.UUID;

public record AssignProviderRequest(
        @NotNull(message = "Provider ID is required")
        UUID providerId,
        @NotBlank(message = "Assignment reason is required")
        @Size(min = 3, max = 500, message = "Reason must be between 3 and 500 characters")
        String reason
) {
}
