package com.homeserve.user.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "provider_verification_events")
public class ProviderVerificationEvent {

    @Id
    private UUID id;

    @Column(name = "provider_id", nullable = false)
    private UUID providerId;

    @Enumerated(EnumType.STRING)
    @Column(name = "from_status", length = 20)
    private VerificationStatus fromStatus;

    @Enumerated(EnumType.STRING)
    @Column(name = "to_status", nullable = false, length = 20)
    private VerificationStatus toStatus;

    @Column(name = "actor_id", nullable = false)
    private UUID actorId;

    @Column(length = 500)
    private String remarks;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected ProviderVerificationEvent() {
    }

    public ProviderVerificationEvent(
            UUID providerId,
            VerificationStatus fromStatus,
            VerificationStatus toStatus,
            UUID actorId,
            String remarks) {
        this.id = UUID.randomUUID();
        this.providerId = providerId;
        this.fromStatus = fromStatus;
        this.toStatus = toStatus;
        this.actorId = actorId;
        this.remarks = remarks;
        this.createdAt = Instant.now();
    }

    public UUID getId() {
        return id;
    }

    public UUID getProviderId() {
        return providerId;
    }

    public VerificationStatus getFromStatus() {
        return fromStatus;
    }

    public VerificationStatus getToStatus() {
        return toStatus;
    }

    public UUID getActorId() {
        return actorId;
    }

    public String getRemarks() {
        return remarks;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}
