package com.homeserve.booking.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "booking_provider_rejections")
@Getter
public class BookingProviderRejection {

    @Id
    private UUID id;

    @Column(name = "booking_id", nullable = false)
    private UUID bookingId;

    @Column(name = "provider_id", nullable = false)
    private UUID providerId;

    @Column(name = "rejected_at", nullable = false, updatable = false)
    private Instant rejectedAt;

    protected BookingProviderRejection() {
    }

    public BookingProviderRejection(UUID bookingId, UUID providerId) {
        this.id = UUID.randomUUID();
        this.bookingId = bookingId;
        this.providerId = providerId;
        this.rejectedAt = Instant.now();
    }
}
