package com.homeserve.booking.service;

import com.homeserve.booking.entity.Booking;
import com.homeserve.booking.entity.BookingStatus;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.time.Instant;
import java.util.UUID;

@Service
public class BookingOtpService {

    private final byte[] secretBytes;
    private final PasswordEncoder passwordEncoder = new BCryptPasswordEncoder();

    public BookingOtpService(@Value("${app.booking.otp-secret:${app.jwt.secret}}") String otpSecret) {
        if (otpSecret == null || otpSecret.isBlank()) {
            throw new IllegalStateException("app.booking.otp-secret must be configured");
        }
        this.secretBytes = otpSecret.getBytes(StandardCharsets.UTF_8);
    }

    public String generateOtp(UUID bookingId, UUID customerId, Instant createdAt) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secretBytes, "HmacSHA256"));
            String payload = bookingId + ":" + customerId + ":" + createdAt.toEpochMilli();
            byte[] digest = mac.doFinal(payload.getBytes(StandardCharsets.UTF_8));
            int raw = ((digest[0] & 0x7F) << 24)
                    | ((digest[1] & 0xFF) << 16)
                    | ((digest[2] & 0xFF) << 8)
                    | (digest[3] & 0xFF);
            int code = 100000 + (raw % 900000);
            return Integer.toString(code);
        } catch (GeneralSecurityException ex) {
            throw new IllegalStateException("Unable to compute completion OTP", ex);
        }
    }

    public String hashOtp(String plainOtp) {
        return passwordEncoder.encode(plainOtp);
    }

    public boolean matches(String plainOtp, String hash) {
        if (plainOtp == null || hash == null) {
            return false;
        }
        return passwordEncoder.matches(plainOtp.trim(), hash);
    }

    public String visibleOtpForCustomer(Booking booking, UUID callerId) {
        if (booking == null || callerId == null || !booking.getCustomerId().equals(callerId)) {
            return null;
        }
        if (booking.getStatus() == BookingStatus.COMPLETED
                || booking.getStatus() == BookingStatus.CANCELLED
                || booking.getStatus() == BookingStatus.EXPIRED) {
            return null;
        }
        return generateOtp(booking.getId(), booking.getCustomerId(), booking.getCreatedAt());
    }
}
