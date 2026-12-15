package com.homeserve.catalog.service;

import com.homeserve.catalog.dto.InternalServiceSummaryResponse;
import com.homeserve.catalog.dto.ServiceResponse;
import com.homeserve.catalog.exception.ApiException;
import com.homeserve.catalog.repository.ServiceItemRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class InternalCatalogService {

    public static final int MAX_BATCH_IDS = 100;

    private final ServiceItemRepository serviceItemRepository;

    @Transactional(readOnly = true)
    public ServiceResponse getServiceById(UUID id) {
        return serviceItemRepository.findWithCategoryById(id)
                .map(ServiceResponse::from)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "Service not found"));
    }

    @Transactional(readOnly = true)
    public List<InternalServiceSummaryResponse> getServicesByIds(List<UUID> ids) {
        if (ids == null || ids.isEmpty()) {
            return List.of();
        }
        Set<UUID> uniqueIds = new LinkedHashSet<>(ids);
        if (uniqueIds.size() > MAX_BATCH_IDS) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "TOO_MANY_IDS",
                    "At most " + MAX_BATCH_IDS + " service IDs can be requested at once");
        }
        return serviceItemRepository.findWithCategoryByIdIn(uniqueIds).stream()
                .map(InternalServiceSummaryResponse::from)
                .toList();
    }
}
