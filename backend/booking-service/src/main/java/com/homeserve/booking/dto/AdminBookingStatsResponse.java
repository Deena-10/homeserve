package com.homeserve.booking.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

public record AdminBookingStatsResponse(
        Instant from,
        Instant to,
        long totalBookings,
        long completedCount,
        long cancelledCount,
        BigDecimal cancellationRate,
        BigDecimal totalRevenue,
        Map<String, Long> countsByStatus,
        List<TopServiceStat> topServices,
        List<DailyBookingStat> bookingsPerDay
) {
    public record TopServiceStat(
            UUID serviceId,
            String serviceName,
            String categoryName,
            long completedCount,
            BigDecimal revenue
    ) {
    }

    public record DailyBookingStat(
            String date,
            long totalCount,
            long completedCount,
            long cancelledCount
    ) {
    }
}
