package com.homeserve.user.repository;

import com.homeserve.user.entity.ProviderProfile;
import com.homeserve.user.entity.VerificationStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

import java.util.Optional;
import java.util.UUID;

public interface ProviderProfileRepository
        extends JpaRepository<ProviderProfile, UUID>, JpaSpecificationExecutor<ProviderProfile> {

    Optional<ProviderProfile> findByUserId(UUID userId);

    boolean existsByUserId(UUID userId);

    Optional<ProviderProfile> findByIdAndVerificationStatus(UUID id, VerificationStatus verificationStatus);

    Page<ProviderProfile> findByVerificationStatus(VerificationStatus verificationStatus, Pageable pageable);
}
