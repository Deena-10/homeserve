package com.homeserve.user.dto;

import java.util.Map;

public record AdminProviderStatsResponse(
        long totalProviders,
        Map<String, Long> byVerificationStatus,
        long onlineCount
) {
}
