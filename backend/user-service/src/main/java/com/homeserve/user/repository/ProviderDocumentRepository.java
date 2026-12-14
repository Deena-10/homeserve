package com.homeserve.user.repository;

import com.homeserve.user.entity.DocumentType;
import com.homeserve.user.entity.ProviderDocument;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ProviderDocumentRepository extends JpaRepository<ProviderDocument, UUID> {

    List<ProviderDocument> findByProviderIdOrderByCreatedAtDesc(UUID providerId);

    Optional<ProviderDocument> findByIdAndProviderId(UUID id, UUID providerId);

    long countByProviderId(UUID providerId);

    boolean existsByProviderIdAndDocType(UUID providerId, DocumentType docType);
}
