package com.homeserve.booking.service;

import com.homeserve.booking.dto.InvoiceResponse;
import com.homeserve.booking.entity.Booking;
import com.homeserve.booking.entity.BookingStatus;
import com.homeserve.booking.entity.Invoice;
import com.homeserve.booking.exception.ApiException;
import com.homeserve.booking.exception.ResourceNotFoundException;
import com.homeserve.booking.repository.BookingRepository;
import com.homeserve.booking.repository.InvoiceRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.Year;
import java.time.ZoneOffset;
import java.util.UUID;

@Service
public class InvoiceService {

    private static final String PAYMENT_NOTE = "Pay on service";

    private final InvoiceRepository invoiceRepository;
    private final BookingRepository bookingRepository;
    private final BigDecimal taxPercent;

    public InvoiceService(
            InvoiceRepository invoiceRepository,
            BookingRepository bookingRepository,
            @Value("${app.booking.tax-percent:0}") BigDecimal taxPercent) {
        this.invoiceRepository = invoiceRepository;
        this.bookingRepository = bookingRepository;
        this.taxPercent = taxPercent.setScale(2, RoundingMode.HALF_UP);
    }

    @Transactional
    public InvoiceResponse createForCompletedBooking(Booking booking) {
        if (booking.getStatus() != BookingStatus.COMPLETED) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "BOOKING_NOT_COMPLETED",
                    "Invoice can only be generated for completed bookings");
        }
        return invoiceRepository.findByBookingId(booking.getId())
                .map(InvoiceResponse::from)
                .orElseGet(() -> createNewInvoice(booking));
    }

    @Transactional(readOnly = true)
    public InvoiceResponse getInvoiceForParticipant(Jwt jwt, UUID bookingId) {
        UUID callerId = BookingService.parseUserId(jwt);
        String role = BookingService.parseRole(jwt);
        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new ResourceNotFoundException("Booking not found"));

        boolean isParticipant = ("CUSTOMER".equals(role) && booking.getCustomerId().equals(callerId))
                || ("PROVIDER".equals(role) && callerId.equals(booking.getProviderUserId()));
        if (!isParticipant) {
            throw new ResourceNotFoundException("Invoice not found");
        }

        Invoice invoice = invoiceRepository.findByBookingId(bookingId)
                .orElseThrow(() -> new ResourceNotFoundException("Invoice not available until booking is completed"));
        return InvoiceResponse.from(invoice);
    }

    private InvoiceResponse createNewInvoice(Booking booking) {
        long seq = invoiceRepository.nextInvoiceSequenceValue();
        int year = Year.now(ZoneOffset.UTC).getValue();
        String invoiceNumber = String.format("HS-%d-%06d", year, seq);

        BigDecimal subtotal = (booking.getFinalPrice() != null
                ? booking.getFinalPrice()
                : booking.getEstimatedPrice())
                .setScale(2, RoundingMode.HALF_UP);
        BigDecimal taxAmount = subtotal
                .multiply(taxPercent)
                .divide(new BigDecimal("100"), 2, RoundingMode.HALF_UP);
        BigDecimal totalAmount = subtotal.add(taxAmount).setScale(2, RoundingMode.HALF_UP);

        String providerName = booking.getProviderName() != null ? booking.getProviderName() : "Provider";
        Invoice saved = invoiceRepository.save(new Invoice(
                booking.getId(),
                invoiceNumber,
                Instant.now(),
                booking.getCustomerId(),
                booking.getCustomerName(),
                booking.getProviderId(),
                providerName,
                booking.getServiceName(),
                booking.getPriceType(),
                subtotal,
                taxPercent,
                taxAmount,
                totalAmount,
                PAYMENT_NOTE));
        return InvoiceResponse.from(saved);
    }
}
