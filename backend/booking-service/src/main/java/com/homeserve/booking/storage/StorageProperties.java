package com.homeserve.booking.storage;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "app.storage")
public record StorageProperties(
        String provider,
        String endpoint,
        String bucket,
        String accessKey,
        String secretKey,
        String region
) {
}
