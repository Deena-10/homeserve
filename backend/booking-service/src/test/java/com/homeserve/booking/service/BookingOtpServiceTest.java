package com.homeserve.booking.service;

import com.homeserve.booking.entity.AddressSnapshot;
import com.homeserve.booking.entity.Booking;
import com.homeserve.booking.entity.BookingStatus;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

class BookingOtpServiceTest {

    private final BookingOtpService otpService = new BookingOtpService("test-otp-secret-key-32-chars-minimum");

    @Test
    void hashesOtpAndShowsOnlyToCustomerBeforeTerminalStatus() {
        UUID bookingId = UUID.randomUUID();
        UUID customerId = UUID.randomUUID();
        UUID otherUserId = UUID.randomUUID();
        Instant now = Instant.now().truncatedTo(ChronoUnit.MILLIS);

        String otp = otpService.generateOtp(bookingId, customerId, now);
        String hash = otpService.hashOtp(otp);

        assertThat(otp).matches("\\d{6}");
        assertThat(hash).isNotEqualTo(otp);
        assertThat(otpService.matches(otp, hash)).isTrue();
        assertThat(otpService.matches("000000", hash)).isFalse();

        Booking booking = new Booking(
                bookingId,
                customerId,
                "Asha",
                "9876543210",
                UUID.randomUUID(),
                "AC Service",
                "AC Repair",
                "FIXED",
                new BigDecimal("499.00"),
                now.plus(1, ChronoUnit.DAYS),
                now.plus(1, ChronoUnit.DAYS).plus(1, ChronoUnit.HOURS),
                new AddressSnapshot(UUID.randomUUID(), "Home", "12 RS Puram", null, "Coimbatore", "TN", "641002", null, null),
                "AC not cooling properly",
                hash,
                now);

        assertThat(otpService.visibleOtpForCustomer(booking, customerId)).isEqualTo(otp);
        assertThat(otpService.visibleOtpForCustomer(booking, otherUserId)).isNull();

        booking.setStatus(BookingStatus.COMPLETED);
        assertThat(otpService.visibleOtpForCustomer(booking, customerId)).isNull();
    }
}
