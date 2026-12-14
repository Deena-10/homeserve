package com.homeserve.user.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.math.BigDecimal;
import java.util.UUID;

@Entity
@Table(name = "provider_services")
public class ProviderService {

    @Id
    private UUID id;

    @Column(name = "provider_id", nullable = false)
    private UUID providerId;

    @Column(name = "service_id", nullable = false)
    private UUID serviceId;

    @Column(name = "custom_price", precision = 10, scale = 2)
    private BigDecimal customPrice;

    protected ProviderService() {
    }

    public ProviderService(UUID providerId, UUID serviceId, BigDecimal customPrice) {
        this.id = UUID.randomUUID();
        this.providerId = providerId;
        this.serviceId = serviceId;
        this.customPrice = customPrice;
    }

    public UUID getId() {
        return id;
    }

    public UUID getProviderId() {
        return providerId;
    }

    public UUID getServiceId() {
        return serviceId;
    }

    public BigDecimal getCustomPrice() {
        return customPrice;
    }
}
