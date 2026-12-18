package com.homeserve.auth.service;

import com.homeserve.auth.config.RateLimitProperties;
import com.homeserve.auth.exception.RateLimitExceededException;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Locale;
import java.util.concurrent.ConcurrentHashMap;

@Component
public class AuthRateLimiter {

    private static final String FORWARDED_FOR_HEADER = "X-Forwarded-For";

    private final RateLimitProperties properties;
    private final Clock clock;
    private final ConcurrentHashMap<String, Deque<Instant>> buckets = new ConcurrentHashMap<>();

    @Autowired
    public AuthRateLimiter(RateLimitProperties properties) {
        this(properties, Clock.systemUTC());
    }

    public AuthRateLimiter(RateLimitProperties properties, Clock clock) {
        this.properties = properties;
        this.clock = clock;
    }

    public void checkAuthAttempt(HttpServletRequest request, String emailOrNull) {
        if (!properties.enabled()) {
            return;
        }
        String clientIp = extractClientIp(request);
        checkLimit("ip:" + clientIp, properties.ipMaxRequests());
        if (emailOrNull != null && !emailOrNull.isBlank()) {
            String normalizedEmail = emailOrNull.trim().toLowerCase(Locale.ROOT);
            checkLimit("email:" + normalizedEmail, properties.emailMaxRequests());
        }
    }

    public void clear() {
        buckets.clear();
    }

    public String extractClientIp(HttpServletRequest request) {
        String forwarded = request.getHeader(FORWARDED_FOR_HEADER);
        if (forwarded != null && !forwarded.isBlank()) {
            String[] parts = forwarded.split(",");
            for (int i = parts.length - 1; i >= 0; i--) {
                String candidate = parts[i].trim();
                if (!candidate.isEmpty()) {
                    return candidate;
                }
            }
        }
        String remoteAddr = request.getRemoteAddr();
        return (remoteAddr != null && !remoteAddr.isBlank()) ? remoteAddr.trim() : "unknown";
    }

    private void checkLimit(String key, int maxRequests) {
        if (maxRequests <= 0) {
            return;
        }
        Instant now = clock.instant();
        Duration window = Duration.ofSeconds(Math.max(properties.windowSeconds(), 1));
        Instant cutoff = now.minus(window);
        Deque<Instant> timestamps = buckets.computeIfAbsent(key, ignored -> new ArrayDeque<>());

        synchronized (timestamps) {
            while (!timestamps.isEmpty() && !timestamps.peekFirst().isAfter(cutoff)) {
                timestamps.removeFirst();
            }
            if (timestamps.size() >= maxRequests) {
                Instant oldest = timestamps.peekFirst();
                long millisUntilReset = oldest == null
                        ? window.toMillis()
                        : Math.max(Duration.between(now, oldest.plus(window)).toMillis(), 1000L);
                long retryAfterSeconds = Math.max((millisUntilReset + 999L) / 1000L, 1L);
                throw new RateLimitExceededException(
                        "Too many authentication attempts. Please try again in " + retryAfterSeconds + " seconds.",
                        retryAfterSeconds);
            }
            timestamps.addLast(now);
        }
    }
}
