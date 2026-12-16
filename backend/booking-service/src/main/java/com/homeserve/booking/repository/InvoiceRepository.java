package com.homeserve.booking.repository;

import com.homeserve.booking.entity.Invoice;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.Optional;
import java.util.UUID;

public interface InvoiceRepository extends JpaRepository<Invoice, UUID> {

    Optional<Invoice> findByBookingId(UUID bookingId);

    @Query(value = "SELECT nextval('booking.invoice_number_seq')", nativeQuery = true)
    long nextInvoiceSequenceValue();
}
