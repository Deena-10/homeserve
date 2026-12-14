package com.homeserve.user.repository;

import com.homeserve.user.entity.ProviderAvailability;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.UUID;

public interface ProviderAvailabilityRepository extends JpaRepository<ProviderAvailability, UUID> {

    List<ProviderAvailability> findByProviderIdOrderByDayOfWeekAsc(UUID providerId);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("DELETE FROM ProviderAvailability pa WHERE pa.providerId = :providerId")
    void deleteAllByProviderId(@Param("providerId") UUID providerId);
}
