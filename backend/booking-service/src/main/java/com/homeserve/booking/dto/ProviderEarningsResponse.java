package com.homeserve.booking.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record ProviderEarningsResponse(
        Instant from,
        Instant to,
        String groupBy,
        String billingLabel,
        BigDecimal totalBilledAmount,
        long completedJobCount,
        BigDecimal averagePerJob,
        List<EarningsPeriodPoint> series,
        List<CompletedJobItem> jobs
) {
    public record EarningsPeriodPoint(
            String period,
            BigDecimal billedAmount,
            long jobCount
    ) {
    }

    public record CompletedJobItem(
            UUID bookingId,
            String serviceName,
            String customerName,
            Instant scheduledStart,
            Instant completedAt,
            BigDecimal billedAmount,
            UUID invoiceId,
            String invoiceNumber
    ) {
    }
}
