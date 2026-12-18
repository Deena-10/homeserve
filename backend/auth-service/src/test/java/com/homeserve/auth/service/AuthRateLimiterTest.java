package com.homeserve.auth.service;

import com.homeserve.auth.config.RateLimitProperties;
import com.homeserve.auth.exception.RateLimitExceededException;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class AuthRateLimiterTest {

    @Test
    void enforcesIpAndEmailWindowsAndResetsAfterWindowSlides() {
        MutableClock clock = new MutableClock(Instant.parse("2026-12-18T10:00:00Z"));
        AuthRateLimiter limiter = new AuthRateLimiter(new RateLimitProperties(true, 60, 4, 2), clock);

        MockHttpServletRequest req = new MockHttpServletRequest();
        req.setRemoteAddr("10.0.0.5");

        limiter.checkAuthAttempt(req, "alice@example.com");
        limiter.checkAuthAttempt(req, "alice@example.com");

        // 3rd attempt for same email fails by email limit (2), also consuming 3rd IP slot
        assertThatThrownBy(() -> limiter.checkAuthAttempt(req, "ALICE@example.com"))
                .isInstanceOf(RateLimitExceededException.class)
                .satisfies(ex -> assertThat(((RateLimitExceededException) ex).getRetryAfterSeconds())
                        .isBetween(1L, 60L));

        // 4th distinct email succeeds on same IP up to IP limit (4)
        limiter.checkAuthAttempt(req, "bob@example.com");
        assertThatThrownBy(() -> limiter.checkAuthAttempt(req, "carol@example.com"))
                .isInstanceOf(RateLimitExceededException.class);

        // Advance past 60-second window -> allowed again
        clock.advanceSeconds(61);
        limiter.checkAuthAttempt(req, "alice@example.com");
    }

    @Test
    void extractsRightmostForwardedIpSoSpoofedLeftIpDoesNotBypass() {
        AuthRateLimiter limiter = new AuthRateLimiter(new RateLimitProperties(true, 60, 1, 10));

        MockHttpServletRequest first = new MockHttpServletRequest();
        first.addHeader("X-Forwarded-For", "198.51.100.1, 203.0.113.50");
        assertThat(limiter.extractClientIp(first)).isEqualTo("203.0.113.50");
        limiter.checkAuthAttempt(first, null);

        // Attacker spoofs a different leftmost IP while proxy IP stays 203.0.113.50 -> blocked
        MockHttpServletRequest spoofed = new MockHttpServletRequest();
        spoofed.addHeader("X-Forwarded-For", "192.0.2.99, 203.0.113.50");
        assertThatThrownBy(() -> limiter.checkAuthAttempt(spoofed, null))
                .isInstanceOf(RateLimitExceededException.class);
    }

    private static final class MutableClock extends Clock {
        private Instant current;

        private MutableClock(Instant start) {
            this.current = start;
        }

        void advanceSeconds(long seconds) {
            this.current = this.current.plusSeconds(seconds);
        }

        @Override
        public ZoneId getZone() {
            return ZoneId.of("UTC");
        }

        @Override
        public Clock withZone(ZoneId zone) {
            return this;
        }

        @Override
        public Instant instant() {
            return current;
        }
    }
}
