package com.homeserve.booking.service;

import com.homeserve.booking.entity.Booking;
import com.homeserve.booking.repository.BookingRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Instant;
import java.util.UUID;

@Service
public class BookingOtpAttemptService {

    private final BookingRepository bookingRepository;
    private final TransactionTemplate requiresNewTemplate;

    public BookingOtpAttemptService(
            BookingRepository bookingRepository,
            PlatformTransactionManager transactionManager) {
        this.bookingRepository = bookingRepository;
        this.requiresNewTemplate = new TransactionTemplate(transactionManager);
        this.requiresNewTemplate.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
    }

    public int incrementFailedAttempts(UUID bookingId) {
        Integer updated = requiresNewTemplate.execute(status -> {
            Booking booking = bookingRepository.findById(bookingId).orElse(null);
            if (booking == null) {
                return 0;
            }
            int next = booking.getOtpFailedAttempts() + 1;
            booking.setOtpFailedAttempts(next);
            booking.setUpdatedAt(Instant.now());
            bookingRepository.saveAndFlush(booking);
            return next;
        });
        return updated == null ? 0 : updated;
    }
}
