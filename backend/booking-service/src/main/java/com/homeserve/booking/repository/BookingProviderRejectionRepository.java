package com.homeserve.booking.repository;

import com.homeserve.booking.entity.BookingProviderRejection;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface BookingProviderRejectionRepository extends JpaRepository<BookingProviderRejection, UUID> {

    boolean existsByBookingIdAndProviderId(UUID bookingId, UUID providerId);
}
