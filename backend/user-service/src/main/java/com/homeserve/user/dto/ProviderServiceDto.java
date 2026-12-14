package com.homeserve.user.dto;

import com.homeserve.user.entity.ProviderService;

import java.math.BigDecimal;
import java.util.UUID;

public record ProviderServiceDto(UUID serviceId, BigDecimal customPrice) {

    public static ProviderServiceDto from(ProviderService entity) {
        return new ProviderServiceDto(entity.getServiceId(), entity.getCustomPrice());
    }
}
