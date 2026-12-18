package com.homeserve.auth.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "app.rate-limit")
public record RateLimitProperties(
        boolean enabled,
        int windowSeconds,
        int ipMaxRequests,
        int emailMaxRequests
) {
}
