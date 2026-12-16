package com.homeserve.booking.dto;

import java.time.Instant;
import java.util.UUID;

public record RecentCustomerDto(
        UUID customerId,
        String customerName,
        String city,
        Instant lastServiceDate,
        long completedJobsCount
) {
}
