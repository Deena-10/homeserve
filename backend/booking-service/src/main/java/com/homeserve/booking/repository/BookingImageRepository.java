package com.homeserve.booking.repository;

import com.homeserve.booking.entity.BookingImage;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface BookingImageRepository extends JpaRepository<BookingImage, UUID> {

    List<BookingImage> findByBookingIdOrderByCreatedAtAsc(UUID bookingId);

    long countByBookingId(UUID bookingId);

    Optional<BookingImage> findByIdAndBookingId(UUID id, UUID bookingId);
}
