package com.homeserve.user.dto;

import com.homeserve.user.entity.DocumentStatus;
import com.homeserve.user.entity.DocumentType;
import com.homeserve.user.entity.ProviderDocument;

import java.time.Instant;
import java.util.UUID;

public record ProviderDocumentDto(
        UUID id,
        DocumentType docType,
        String originalName,
        String contentType,
        long sizeBytes,
        DocumentStatus status,
        String remarks,
        Instant reviewedAt,
        Instant createdAt
) {
    public static ProviderDocumentDto from(ProviderDocument doc) {
        return new ProviderDocumentDto(
                doc.getId(),
                doc.getDocType(),
                doc.getOriginalName(),
                doc.getContentType(),
                doc.getSizeBytes(),
                doc.getStatus(),
                doc.getRemarks(),
                doc.getReviewedAt(),
                doc.getCreatedAt()
        );
    }
}
