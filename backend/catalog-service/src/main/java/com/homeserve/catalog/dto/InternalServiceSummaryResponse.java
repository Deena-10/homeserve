package com.homeserve.catalog.dto;

import com.homeserve.catalog.entity.ServiceItem;

import java.util.UUID;

public record InternalServiceSummaryResponse(
        UUID id,
        String name,
        String categoryName,
        boolean active
) {
    public static InternalServiceSummaryResponse from(ServiceItem service) {
        return new InternalServiceSummaryResponse(
                service.getId(),
                service.getName(),
                service.getCategory().getName(),
                service.isActive()
        );
    }
}
