package com.homeserve.booking.repository;

import com.homeserve.booking.dto.RecentCustomerDto;
import com.homeserve.booking.entity.Booking;
import com.homeserve.booking.entity.BookingStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface BookingRepository extends JpaRepository<Booking, UUID>, JpaSpecificationExecutor<Booking> {

    Optional<Booking> findByIdAndCustomerId(UUID id, UUID customerId);

    Optional<Booking> findByIdAndProviderUserId(UUID id, UUID providerUserId);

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

    @Query("""
            SELECT b FROM Booking b
             WHERE b.status = com.homeserve.booking.entity.BookingStatus.REQUESTED
               AND b.providerId IS NULL
               AND b.serviceId IN :serviceIds
               AND LOWER(b.city) = LOWER(:city)
               AND NOT EXISTS (
                   SELECT 1 FROM BookingProviderRejection r
                    WHERE r.bookingId = b.id AND r.providerId = :providerId
               )
             ORDER BY b.scheduledStart ASC
            """)
    Page<Booking> findMatchingOpenRequests(
            @Param("serviceIds") Collection<UUID> serviceIds,
            @Param("city") String city,
            @Param("providerId") UUID providerId,
            Pageable pageable);

    @Query("""
            SELECT COUNT(b) > 0 FROM Booking b
             WHERE b.providerId = :providerId
               AND b.status IN (
                   com.homeserve.booking.entity.BookingStatus.ACCEPTED,
                   com.homeserve.booking.entity.BookingStatus.PROVIDER_ON_THE_WAY,
                   com.homeserve.booking.entity.BookingStatus.IN_PROGRESS
               )
               AND b.scheduledStart < :scheduledEnd
               AND b.scheduledEnd > :scheduledStart
            """)
    boolean existsOverlappingActiveBooking(
            @Param("providerId") UUID providerId,
            @Param("scheduledStart") Instant scheduledStart,
            @Param("scheduledEnd") Instant scheduledEnd);

    @Query("""
            SELECT COUNT(b) > 0 FROM Booking b
             WHERE b.providerId = :providerId
               AND b.id <> :excludeBookingId
               AND b.status IN (
                   com.homeserve.booking.entity.BookingStatus.ACCEPTED,
                   com.homeserve.booking.entity.BookingStatus.PROVIDER_ON_THE_WAY,
                   com.homeserve.booking.entity.BookingStatus.IN_PROGRESS
               )
               AND b.scheduledStart < :scheduledEnd
               AND b.scheduledEnd > :scheduledStart
            """)
    boolean existsOverlappingActiveBookingExcluding(
            @Param("providerId") UUID providerId,
            @Param("excludeBookingId") UUID excludeBookingId,
            @Param("scheduledStart") Instant scheduledStart,
            @Param("scheduledEnd") Instant scheduledEnd);

    List<Booking> findByCreatedAtBetweenOrderByCreatedAtAsc(Instant from, Instant to);

    List<Booking> findByProviderUserIdAndStatusAndUpdatedAtBetweenOrderByUpdatedAtDesc(
            UUID providerUserId,
            BookingStatus status,
            Instant from,
            Instant to);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("""
            UPDATE Booking b
               SET b.providerId = :providerId,
                   b.providerUserId = :providerUserId,
                   b.providerName = :providerName,
                   b.status = com.homeserve.booking.entity.BookingStatus.ACCEPTED,
                   b.version = b.version + 1,
                   b.updatedAt = :now
             WHERE b.id = :bookingId
               AND b.status = com.homeserve.booking.entity.BookingStatus.REQUESTED
               AND b.providerId IS NULL
            """)
    int acceptBookingAtomically(
            @Param("bookingId") UUID bookingId,
            @Param("providerId") UUID providerId,
            @Param("providerUserId") UUID providerUserId,
            @Param("providerName") String providerName,
            @Param("now") Instant now);

    @Query("""
            SELECT b FROM Booking b
             WHERE b.status = com.homeserve.booking.entity.BookingStatus.REQUESTED
               AND b.createdAt < :cutoff
            """)
    List<Booking> findStaleRequestedBookings(@Param("cutoff") Instant cutoff);

    @Query(value = """
            SELECT new com.homeserve.booking.dto.RecentCustomerDto(
                b.customerId,
                MAX(b.customerName),
                MAX(b.city),
                MAX(b.updatedAt),
                COUNT(b)
            )
              FROM Booking b
             WHERE b.providerUserId = :providerUserId
               AND b.status = com.homeserve.booking.entity.BookingStatus.COMPLETED
             GROUP BY b.customerId
             ORDER BY MAX(b.updatedAt) DESC
            """,
            countQuery = """
            SELECT COUNT(DISTINCT b.customerId)
              FROM Booking b
             WHERE b.providerUserId = :providerUserId
               AND b.status = com.homeserve.booking.entity.BookingStatus.COMPLETED
            """)
    Page<RecentCustomerDto> findRecentCustomers(
            @Param("providerUserId") UUID providerUserId,
            Pageable pageable);
}
