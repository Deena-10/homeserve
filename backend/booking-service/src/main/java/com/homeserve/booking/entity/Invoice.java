package com.homeserve.booking.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "invoices")
@Getter
public class Invoice {

    @Id
    private UUID id;

    @Column(name = "booking_id", nullable = false, unique = true)
    private UUID bookingId;

    @Column(name = "invoice_number", nullable = false, unique = true, length = 30)
    private String invoiceNumber;

    @Column(name = "issued_at", nullable = false, updatable = false)
    private Instant issuedAt;

    @Column(name = "customer_id", nullable = false)
    private UUID customerId;

    @Column(name = "customer_name", nullable = false, length = 120)
    private String customerName;

    @Column(name = "provider_id", nullable = false)
    private UUID providerId;

    @Column(name = "provider_name", nullable = false, length = 120)
    private String providerName;

    @Column(name = "service_name", nullable = false, length = 150)
    private String serviceName;

    @Column(name = "price_type", nullable = false, length = 20)
    private String priceType;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal subtotal;

    @Column(name = "tax_percent", nullable = false, precision = 5, scale = 2)
    private BigDecimal taxPercent;

    @Column(name = "tax_amount", nullable = false, precision = 12, scale = 2)
    private BigDecimal taxAmount;

    @Column(name = "total_amount", nullable = false, precision = 12, scale = 2)
    private BigDecimal totalAmount;

    @Column(name = "payment_note", nullable = false, length = 120)
    private String paymentNote;

    protected Invoice() {
    }

    public Invoice(
            UUID bookingId,
            String invoiceNumber,
            Instant issuedAt,
            UUID customerId,
            String customerName,
            UUID providerId,
            String providerName,
            String serviceName,
            String priceType,
            BigDecimal subtotal,
            BigDecimal taxPercent,
            BigDecimal taxAmount,
            BigDecimal totalAmount,
            String paymentNote) {
        this.id = UUID.randomUUID();
        this.bookingId = bookingId;
        this.invoiceNumber = invoiceNumber;
        this.issuedAt = issuedAt;
        this.customerId = customerId;
        this.customerName = customerName;
        this.providerId = providerId;
        this.providerName = providerName;
        this.serviceName = serviceName;
        this.priceType = priceType;
        this.subtotal = subtotal;
        this.taxPercent = taxPercent;
        this.taxAmount = taxAmount;
        this.totalAmount = totalAmount;
        this.paymentNote = paymentNote;
    }
}
