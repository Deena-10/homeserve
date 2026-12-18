package com.homeserve.auth.dto;

import java.util.Map;

public record AdminAuthStatsResponse(
        long totalUsers,
        Map<String, Long> byRole,
        Map<String, Long> byStatus
) {
}
