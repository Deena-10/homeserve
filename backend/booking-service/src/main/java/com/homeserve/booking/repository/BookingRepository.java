package com.homeserve.booking.repository;

import com.homeserve.booking.entity.Booking;
import com.homeserve.booking.entity.BookingStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.Optional;
import java.util.UUID;

public interface BookingRepository extends JpaRepository<Booking, UUID> {

    Optional<Booking> findByIdAndCustomerId(UUID id, UUID customerId);

    Page<Booking> findByCustomerIdOrderByCreatedAtDesc(UUID customerId, Pageable pageable);

    Page<Booking> findByCustomerIdAndStatusInOrderByCreatedAtDesc(
            UUID customerId,
            Collection<BookingStatus> statuses,
            Pageable pageable);

    Page<Booking> findByProviderUserIdOrderByCreatedAtDesc(UUID providerUserId, Pageable pageable);

    Page<Booking> findByProviderUserIdAndStatusInOrderByCreatedAtDesc(
            UUID providerUserId,
            Collection<BookingStatus> statuses,
            Pageable pageable);
}
