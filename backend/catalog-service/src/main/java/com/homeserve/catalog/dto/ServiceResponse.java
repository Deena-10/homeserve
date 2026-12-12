package com.homeserve.catalog.dto;

import com.homeserve.catalog.entity.PricingType;
import com.homeserve.catalog.entity.ServiceItem;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

public record ServiceResponse(
        UUID id,
        UUID categoryId,
        String categoryName,
        String categorySlug,
        String name,
        String description,
        PricingType pricingType,
        BigDecimal basePrice,
        String unit,
        Integer durationMinutes,
        boolean active,
        Instant createdAt
) {
    public static ServiceResponse from(ServiceItem service) {
        return new ServiceResponse(
                service.getId(),
                service.getCategory().getId(),
                service.getCategory().getName(),
                service.getCategory().getSlug(),
                service.getName(),
                service.getDescription(),
                service.getPricingType(),
                service.getBasePrice(),
                service.getUnit(),
                service.getDurationMinutes(),
                service.isActive(),
                service.getCreatedAt()
        );
    }
}
