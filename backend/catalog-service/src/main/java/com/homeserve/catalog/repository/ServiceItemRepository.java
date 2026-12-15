package com.homeserve.catalog.repository;

import com.homeserve.catalog.entity.ServiceItem;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ServiceItemRepository
        extends JpaRepository<ServiceItem, UUID>, JpaSpecificationExecutor<ServiceItem> {

    @Override
    @EntityGraph(attributePaths = "category")
    Page<ServiceItem> findAll(Specification<ServiceItem> spec, Pageable pageable);

    @EntityGraph(attributePaths = "category")
    @Query("SELECT s FROM ServiceItem s JOIN s.category c WHERE s.id = :id AND s.active = true AND c.active = true")
    Optional<ServiceItem> findActiveById(@Param("id") UUID id);

    @EntityGraph(attributePaths = "category")
    @Query("SELECT s FROM ServiceItem s JOIN s.category c WHERE s.id = :id")
    Optional<ServiceItem> findWithCategoryById(@Param("id") UUID id);

    @EntityGraph(attributePaths = "category")
    List<ServiceItem> findWithCategoryByIdIn(Collection<UUID> ids);
}
