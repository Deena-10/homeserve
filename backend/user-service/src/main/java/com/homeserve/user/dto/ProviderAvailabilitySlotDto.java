package com.homeserve.user.dto;

import com.homeserve.user.entity.ProviderAvailability;

import java.time.LocalTime;

public record ProviderAvailabilitySlotDto(short dayOfWeek, LocalTime startTime, LocalTime endTime) {

    public static ProviderAvailabilitySlotDto from(ProviderAvailability entity) {
        return new ProviderAvailabilitySlotDto(
                entity.getDayOfWeek(),
                entity.getStartTime(),
                entity.getEndTime()
        );
    }
}
