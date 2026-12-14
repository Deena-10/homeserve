package com.homeserve.user.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalTime;
import java.util.List;

public record ProviderAvailabilityRequest(
        @NotNull(message = "Availability slots are required")
        @Size(max = 7, message = "At most 7 weekly slots are allowed")
        List<@Valid SlotInput> slots
) {
    public record SlotInput(
            @Min(value = 1, message = "Day of week must be between 1 and 7")
            @Max(value = 7, message = "Day of week must be between 1 and 7")
            short dayOfWeek,

            @NotNull(message = "Start time is required")
            LocalTime startTime,

            @NotNull(message = "End time is required")
            LocalTime endTime
    ) {
    }
}
