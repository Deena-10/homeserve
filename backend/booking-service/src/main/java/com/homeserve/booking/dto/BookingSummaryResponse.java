package com.homeserve.booking.dto;

import com.homeserve.booking.entity.Booking;
import com.homeserve.booking.entity.BookingStatus;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

public record BookingSummaryResponse(
        UUID id,
        UUID customerId,
        String customerName,
        UUID providerId,
        String providerName,
        UUID serviceId,
        String serviceName,
        String categoryName,
        String priceType,
        BigDecimal estimatedPrice,
        BigDecimal finalPrice,
        Instant scheduledStart,
        Instant scheduledEnd,
        String city,
        BookingStatus status,
        Instant createdAt,
        Instant updatedAt
) {
    public static BookingSummaryResponse from(Booking booking) {
        return new BookingSummaryResponse(
                booking.getId(),
                booking.getCustomerId(),
                booking.getCustomerName(),
                booking.getProviderId(),
                booking.getProviderName(),
                booking.getServiceId(),
                booking.getServiceName(),
                booking.getCategoryName(),
                booking.getPriceType(),
                booking.getEstimatedPrice(),
                booking.getFinalPrice(),
                booking.getScheduledStart(),
                booking.getScheduledEnd(),
                booking.getCity(),
                booking.getStatus(),
                booking.getCreatedAt(),
                booking.getUpdatedAt());
    }
}
