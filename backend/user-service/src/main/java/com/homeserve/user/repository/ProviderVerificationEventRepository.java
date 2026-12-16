package com.homeserve.user.repository;

import com.homeserve.user.entity.ProviderVerificationEvent;
import com.homeserve.user.entity.VerificationStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

public interface ProviderVerificationEventRepository extends JpaRepository<ProviderVerificationEvent, UUID> {

    List<ProviderVerificationEvent> findByProviderIdOrderByCreatedAtAsc(UUID providerId);

    Optional<ProviderVerificationEvent> findFirstByProviderIdAndToStatusOrderByCreatedAtDesc(
            UUID providerId,
            VerificationStatus toStatus);

    @Query("""
            SELECT DISTINCT e.providerId
            FROM ProviderVerificationEvent e
            WHERE e.providerId IN :providerIds
              AND e.fromStatus = com.homeserve.user.entity.VerificationStatus.REJECTED
              AND e.toStatus = com.homeserve.user.entity.VerificationStatus.PENDING
            """)
    Set<UUID> findResubmittedProviderIds(@Param("providerIds") Collection<UUID> providerIds);
}
