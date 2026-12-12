package com.homeserve.catalog.controller;

import com.homeserve.catalog.dto.CategoryResponse;
import com.homeserve.catalog.dto.PageResponse;
import com.homeserve.catalog.dto.ServiceResponse;
import com.homeserve.catalog.service.PublicCatalogService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/catalog")
@RequiredArgsConstructor
public class PublicCatalogController {

    private final PublicCatalogService publicCatalogService;

    @GetMapping("/categories")
    public List<CategoryResponse> listActiveCategories() {
        return publicCatalogService.listActiveCategories();
    }

    @GetMapping("/services")
    public PageResponse<ServiceResponse> searchServices(
            @RequestParam(required = false) UUID categoryId,
            @RequestParam(required = false) String q,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return publicCatalogService.searchActiveServices(categoryId, q, page, size);
    }

    @GetMapping("/services/{id}")
    public ServiceResponse getService(@PathVariable UUID id) {
        return publicCatalogService.getActiveService(id);
    }
}
