package com.homeserve.catalog.service;

import com.homeserve.catalog.dto.ServiceResponse;
import com.homeserve.catalog.exception.ApiException;
import com.homeserve.catalog.repository.ServiceItemRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

@Service
@RequiredArgsConstructor
public class InternalCatalogService {

    private final ServiceItemRepository serviceItemRepository;

    @Transactional(readOnly = true)
    public ServiceResponse getServiceById(UUID id) {
        return serviceItemRepository.findWithCategoryById(id)
                .map(ServiceResponse::from)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "Service not found"));
    }
}
