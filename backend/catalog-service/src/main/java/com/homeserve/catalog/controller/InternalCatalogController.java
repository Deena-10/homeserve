package com.homeserve.catalog.controller;

import com.homeserve.catalog.dto.InternalServiceSummaryResponse;
import com.homeserve.catalog.dto.ServiceResponse;
import com.homeserve.catalog.service.InternalCatalogService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/internal/services")
@RequiredArgsConstructor
public class InternalCatalogController {

    private final InternalCatalogService internalCatalogService;

    @GetMapping
    public List<InternalServiceSummaryResponse> getServicesByIds(
            @RequestParam(name = "ids", required = false) List<UUID> ids) {
        return internalCatalogService.getServicesByIds(ids);
    }

    @GetMapping("/{id}")
    public ServiceResponse getService(@PathVariable UUID id) {
        return internalCatalogService.getServiceById(id);
    }
}
