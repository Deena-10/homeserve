package com.homeserve.booking.dto;

import com.homeserve.booking.entity.AddressSnapshot;
import com.homeserve.booking.entity.Booking;
import com.homeserve.booking.entity.BookingStatus;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

public record ProviderBookingRequestDto(
        UUID id,
        String customerFirstName,
        UUID serviceId,
        String serviceName,
        String categoryName,
        String priceType,
        BigDecimal estimatedPrice,
        Instant scheduledStart,
        Instant scheduledEnd,
        String area,
        String city,
        BookingStatus status,
        Instant createdAt
) {
    public static ProviderBookingRequestDto from(Booking booking) {
        AddressSnapshot snapshot = booking.getAddressSnapshot();
        String area = snapshot != null
                ? formatArea(snapshot)
                : booking.getCity();
        return new ProviderBookingRequestDto(
                booking.getId(),
                extractFirstName(booking.getCustomerName()),
                booking.getServiceId(),
                booking.getServiceName(),
                booking.getCategoryName(),
                booking.getPriceType(),
                booking.getEstimatedPrice(),
                booking.getScheduledStart(),
                booking.getScheduledEnd(),
                area,
                booking.getCity(),
                booking.getStatus(),
                booking.getCreatedAt());
    }

    private static String extractFirstName(String fullName) {
        if (fullName == null || fullName.isBlank()) {
            return "Customer";
        }
        String trimmed = fullName.trim();
        int space = trimmed.indexOf(' ');
        return space > 0 ? trimmed.substring(0, space) : trimmed;
    }

    private static String formatArea(AddressSnapshot snapshot) {
        StringBuilder sb = new StringBuilder();
        if (snapshot.label() != null && !snapshot.label().isBlank()) {
            sb.append(snapshot.label().trim());
        }
        if (snapshot.city() != null && !snapshot.city().isBlank()) {
            if (!sb.isEmpty()) {
                sb.append(", ");
            }
            sb.append(snapshot.city().trim());
        }
        if (snapshot.pincode() != null && !snapshot.pincode().isBlank()) {
            if (!sb.isEmpty()) {
                sb.append(' ');
            }
            sb.append(snapshot.pincode().trim());
        }
        return sb.toString();
    }
}
