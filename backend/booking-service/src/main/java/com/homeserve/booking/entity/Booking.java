package com.homeserve.booking.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.UUID;

@Entity
@Table(name = "bookings")
@Getter
@Setter
public class Booking {

    @Id
    private UUID id;

    @Column(name = "customer_id", nullable = false)
    private UUID customerId;

    @Column(name = "customer_name", nullable = false, length = 120)
    private String customerName;

    @Column(name = "customer_phone", length = 30)
    private String customerPhone;

    @Column(name = "provider_id")
    private UUID providerId;

    @Column(name = "provider_user_id")
    private UUID providerUserId;

    @Column(name = "provider_name", length = 120)
    private String providerName;

    @Column(name = "service_id", nullable = false)
    private UUID serviceId;

    @Column(name = "service_name", nullable = false, length = 150)
    private String serviceName;

    @Column(name = "category_name", nullable = false, length = 120)
    private String categoryName;

    @Column(name = "price_type", nullable = false, length = 20)
    private String priceType;

    @Column(name = "estimated_price", nullable = false, precision = 12, scale = 2)
    private BigDecimal estimatedPrice;

    @Column(name = "final_price", precision = 12, scale = 2)
    private BigDecimal finalPrice;

    @Column(name = "scheduled_start", nullable = false)
    private Instant scheduledStart;

    @Column(name = "scheduled_end", nullable = false)
    private Instant scheduledEnd;

    @Column(nullable = false, length = 100)
    private String city;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "address_snapshot", nullable = false, columnDefinition = "jsonb")
    private AddressSnapshot addressSnapshot;

    @Column(name = "problem_description", nullable = false, length = 1000)
    private String problemDescription;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private BookingStatus status;

    @Column(name = "cancel_reason", length = 500)
    private String cancelReason;

    @Column(name = "completion_otp_hash", nullable = false, length = 255)
    private String completionOtpHash;

    @Column(name = "otp_failed_attempts", nullable = false)
    private int otpFailedAttempts;

    @Version
    @Column(nullable = false)
    private Long version;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected Booking() {
    }

    public Booking(
            UUID id,
            UUID customerId,
            String customerName,
            String customerPhone,
            UUID serviceId,
            String serviceName,
            String categoryName,
            String priceType,
            BigDecimal estimatedPrice,
            Instant scheduledStart,
            Instant scheduledEnd,
            AddressSnapshot addressSnapshot,
            String problemDescription,
            String completionOtpHash,
            Instant createdAt) {
        // Truncate createdAt to millis so deterministic OTP inputs match Postgres TIMESTAMPTZ precision.
        Instant normalizedCreatedAt = createdAt.truncatedTo(ChronoUnit.MILLIS);
        this.id = id;
        this.customerId = customerId;
        this.customerName = customerName;
        this.customerPhone = customerPhone;
        this.serviceId = serviceId;
        this.serviceName = serviceName;
        this.categoryName = categoryName;
        this.priceType = priceType;
        this.estimatedPrice = estimatedPrice;
        this.scheduledStart = scheduledStart;
        this.scheduledEnd = scheduledEnd;
        this.city = addressSnapshot.city();
        this.addressSnapshot = addressSnapshot;
        this.problemDescription = problemDescription;
        this.status = BookingStatus.REQUESTED;
        this.completionOtpHash = completionOtpHash;
        this.otpFailedAttempts = 0;
        this.createdAt = normalizedCreatedAt;
        this.updatedAt = normalizedCreatedAt;
    }
}
