package com.homeserve.booking.dto;

import com.homeserve.booking.entity.BookingStatus;
import com.homeserve.booking.entity.BookingStatusHistory;

import java.time.Instant;
import java.util.UUID;

public record BookingStatusHistoryDto(
        UUID id,
        BookingStatus fromStatus,
        BookingStatus toStatus,
        UUID changedBy,
        String note,
        Instant changedAt
) {
    public static BookingStatusHistoryDto from(BookingStatusHistory entry) {
        return new BookingStatusHistoryDto(
                entry.getId(),
                entry.getFromStatus(),
                entry.getToStatus(),
                entry.getChangedBy(),
                entry.getNote(),
                entry.getChangedAt());
    }
}
