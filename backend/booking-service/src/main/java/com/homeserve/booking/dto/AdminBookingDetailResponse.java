package com.homeserve.booking.dto;

import com.homeserve.booking.entity.AddressSnapshot;
import com.homeserve.booking.entity.Booking;
import com.homeserve.booking.entity.BookingStatus;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record AdminBookingDetailResponse(
        UUID id,
        UUID customerId,
        String customerName,
        String customerPhone,
        UUID providerId,
        UUID providerUserId,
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
        AddressSnapshot addressSnapshot,
        String problemDescription,
        BookingStatus status,
        String cancelReason,
        List<BookingImageDto> images,
        List<BookingStatusHistoryDto> history,
        InvoiceResponse invoice,
        ReviewDto review,
        Instant createdAt,
        Instant updatedAt
) {
    public static AdminBookingDetailResponse from(
            Booking booking,
            List<BookingImageDto> images,
            List<BookingStatusHistoryDto> history,
            InvoiceResponse invoice,
            ReviewDto review) {
        return new AdminBookingDetailResponse(
                booking.getId(),
                booking.getCustomerId(),
                booking.getCustomerName(),
                booking.getCustomerPhone(),
                booking.getProviderId(),
                booking.getProviderUserId(),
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
                booking.getAddressSnapshot(),
                booking.getProblemDescription(),
                booking.getStatus(),
                booking.getCancelReason(),
                images,
                history,
                invoice,
                review,
                booking.getCreatedAt(),
                booking.getUpdatedAt());
    }
}
