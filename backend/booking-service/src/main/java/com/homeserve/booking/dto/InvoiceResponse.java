package com.homeserve.booking.dto;

import com.homeserve.booking.entity.Invoice;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record InvoiceResponse(
        UUID id,
        UUID bookingId,
        String invoiceNumber,
        Instant issuedAt,
        UUID customerId,
        String customerName,
        UUID providerId,
        String providerName,
        List<LineItem> lineItems,
        BigDecimal subtotal,
        BigDecimal taxPercent,
        BigDecimal taxAmount,
        BigDecimal totalAmount,
        String paymentNote
) {
    public record LineItem(
            String serviceName,
            String priceType,
            BigDecimal amount
    ) {
    }

    public static InvoiceResponse from(Invoice invoice) {
        return new InvoiceResponse(
                invoice.getId(),
                invoice.getBookingId(),
                invoice.getInvoiceNumber(),
                invoice.getIssuedAt(),
                invoice.getCustomerId(),
                invoice.getCustomerName(),
                invoice.getProviderId(),
                invoice.getProviderName(),
                List.of(new LineItem(invoice.getServiceName(), invoice.getPriceType(), invoice.getSubtotal())),
                invoice.getSubtotal(),
                invoice.getTaxPercent(),
                invoice.getTaxAmount(),
                invoice.getTotalAmount(),
                invoice.getPaymentNote());
    }
}
