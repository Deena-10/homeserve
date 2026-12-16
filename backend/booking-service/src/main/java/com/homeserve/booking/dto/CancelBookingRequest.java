package com.homeserve.booking.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CancelBookingRequest(
        @NotBlank(message = "Cancellation reason is required")
        @Size(min = 3, max = 500, message = "Reason must be between 3 and 500 characters")
        String reason
) {
}
