package com.homeserve.booking.dto;

import com.homeserve.booking.entity.BookingStatus;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;

public record UpdateBookingStatusRequest(
        @NotNull(message = "Target booking status is required")
        BookingStatus status,

        @Size(max = 10, message = "OTP length is invalid")
        String otp,

        @Size(max = 500, message = "Note must be at most 500 characters")
        String note,

        @DecimalMin(value = "0.00", message = "Final price must be non-negative")
        BigDecimal finalPrice
) {
}
