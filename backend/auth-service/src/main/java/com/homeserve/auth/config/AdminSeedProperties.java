package com.homeserve.auth.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "app.seed-admin")
public record AdminSeedProperties(
        String email,
        String password
) {
}
