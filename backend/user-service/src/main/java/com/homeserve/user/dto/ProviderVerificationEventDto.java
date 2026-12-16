package com.homeserve.user.dto;

import com.homeserve.user.entity.ProviderVerificationEvent;
import com.homeserve.user.entity.VerificationStatus;

import java.time.Instant;
import java.util.UUID;

public record ProviderVerificationEventDto(
        UUID id,
        VerificationStatus fromStatus,
        VerificationStatus toStatus,
        UUID actorId,
        String remarks,
        Instant createdAt
) {
    public static ProviderVerificationEventDto from(ProviderVerificationEvent event) {
        return new ProviderVerificationEventDto(
                event.getId(),
                event.getFromStatus(),
                event.getToStatus(),
                event.getActorId(),
                event.getRemarks(),
                event.getCreatedAt()
        );
    }
}
