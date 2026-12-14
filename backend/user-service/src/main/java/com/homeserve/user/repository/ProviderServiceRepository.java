package com.homeserve.user.repository;

import com.homeserve.user.entity.ProviderService;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

public interface ProviderServiceRepository extends JpaRepository<ProviderService, UUID> {

    List<ProviderService> findByProviderId(UUID providerId);

    List<ProviderService> findByProviderIdIn(Collection<UUID> providerIds);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("DELETE FROM ProviderService ps WHERE ps.providerId = :providerId")
    void deleteAllByProviderId(@Param("providerId") UUID providerId);
}
