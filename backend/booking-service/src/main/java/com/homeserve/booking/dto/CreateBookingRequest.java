package com.homeserve.booking.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.UUID;

public record CreateBookingRequest(
        @NotNull(message = "Service is required")
        UUID serviceId,

        @NotNull(message = "Scheduled start time is required")
        Instant scheduledStart,

        @NotNull(message = "Address is required")
        UUID addressId,

        @NotBlank(message = "Problem description is required")
        @Size(min = 5, max = 1000, message = "Description must be between 5 and 1000 characters")
        String description
) {
}
