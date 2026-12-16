package com.homeserve.booking.dto;

import com.homeserve.booking.entity.BookingImage;

import java.time.Instant;
import java.util.UUID;

public record BookingImageDto(
        UUID id,
        UUID bookingId,
        String originalName,
        String contentType,
        long sizeBytes,
        UUID uploadedBy,
        Instant createdAt
) {
    public static BookingImageDto from(BookingImage image) {
        return new BookingImageDto(
                image.getId(),
                image.getBookingId(),
                image.getOriginalName(),
                image.getContentType(),
                image.getSizeBytes(),
                image.getUploadedBy(),
                image.getCreatedAt());
    }
}
