package com.homeserve.booking.dto;

import com.homeserve.booking.entity.Review;

import java.time.Instant;
import java.util.UUID;

public record ReviewDto(
        UUID id,
        UUID bookingId,
        UUID customerId,
        String customerName,
        UUID providerId,
        String serviceName,
        int rating,
        String comment,
        Instant createdAt
) {
    public static ReviewDto from(Review review) {
        return new ReviewDto(
                review.getId(),
                review.getBookingId(),
                review.getCustomerId(),
                review.getCustomerName(),
                review.getProviderId(),
                review.getServiceName(),
                review.getRating(),
                review.getComment(),
                review.getCreatedAt());
    }
}
