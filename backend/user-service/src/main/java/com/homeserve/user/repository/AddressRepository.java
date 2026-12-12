package com.homeserve.user.repository;

import com.homeserve.user.entity.Address;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface AddressRepository extends JpaRepository<Address, UUID> {

    List<Address> findByUserIdOrderByDefaultAddressDescCreatedAtAsc(UUID userId);

    Optional<Address> findByIdAndUserId(UUID id, UUID userId);

    long countByUserId(UUID userId);

    Optional<Address> findFirstByUserIdAndIdNotOrderByCreatedAtAsc(UUID userId, UUID excludeId);

    Optional<Address> findFirstByUserIdOrderByCreatedAtAsc(UUID userId);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("UPDATE Address a SET a.defaultAddress = false WHERE a.userId = :userId AND a.defaultAddress = true")
    int clearDefaultForUser(@Param("userId") UUID userId);
}
