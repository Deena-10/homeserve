package com.homeserve.booking.dto;

import com.homeserve.booking.entity.AddressSnapshot;
import com.homeserve.booking.entity.Booking;
import com.homeserve.booking.entity.BookingStatus;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record BookingDetailResponse(
        UUID id,
        UUID customerId,
        String customerName,
        String customerPhone,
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
        AddressSnapshot addressSnapshot,
        String problemDescription,
        BookingStatus status,
        String cancelReason,
        String completionOtp,
        List<BookingImageDto> images,
        List<BookingStatusHistoryDto> history,
        Instant createdAt,
        Instant updatedAt
) {
    public static BookingDetailResponse from(
            Booking booking,
            String completionOtp,
            List<BookingImageDto> images,
            List<BookingStatusHistoryDto> history) {
        return new BookingDetailResponse(
                booking.getId(),
                booking.getCustomerId(),
                booking.getCustomerName(),
                booking.getCustomerPhone(),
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
                booking.getAddressSnapshot(),
                booking.getProblemDescription(),
                booking.getStatus(),
                booking.getCancelReason(),
                completionOtp,
                images,
                history,
                booking.getCreatedAt(),
                booking.getUpdatedAt());
    }
}
