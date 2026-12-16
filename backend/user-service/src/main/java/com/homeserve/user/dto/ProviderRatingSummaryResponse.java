package com.homeserve.user.dto;

import java.math.BigDecimal;
import java.util.UUID;

public record ProviderRatingSummaryResponse(
        UUID providerId,
        BigDecimal ratingAvg,
        int ratingCount
) {
}
