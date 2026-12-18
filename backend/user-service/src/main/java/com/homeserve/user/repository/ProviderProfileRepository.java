package com.homeserve.user.repository;

import com.homeserve.user.entity.ProviderProfile;
import com.homeserve.user.entity.VerificationStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;
import java.util.UUID;

public interface ProviderProfileRepository
        extends JpaRepository<ProviderProfile, UUID>, JpaSpecificationExecutor<ProviderProfile> {

    Optional<ProviderProfile> findByUserId(UUID userId);

    boolean existsByUserId(UUID userId);

    Optional<ProviderProfile> findByIdAndVerificationStatus(UUID id, VerificationStatus verificationStatus);

    Page<ProviderProfile> findByVerificationStatus(VerificationStatus verificationStatus, Pageable pageable);

    long countByVerificationStatus(VerificationStatus verificationStatus);

    long countByOnlineTrue();

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query(value = """
            UPDATE users.provider_profiles
               SET rating_avg = ROUND(((rating_avg * rating_count) + :rating) / (rating_count + 1.0), 2),
                   rating_count = rating_count + 1,
                   updated_at = NOW()
             WHERE id = :providerId
            """, nativeQuery = true)
    int recordRating(@Param("providerId") UUID providerId, @Param("rating") int rating);
}
