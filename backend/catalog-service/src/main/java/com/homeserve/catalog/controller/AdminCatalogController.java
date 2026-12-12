package com.homeserve.catalog.controller;

import com.homeserve.catalog.dto.CategoryRequest;
import com.homeserve.catalog.dto.CategoryResponse;
import com.homeserve.catalog.dto.PageResponse;
import com.homeserve.catalog.dto.ServiceRequest;
import com.homeserve.catalog.dto.ServiceResponse;
import com.homeserve.catalog.service.AdminCatalogService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/admin/catalog")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
public class AdminCatalogController {

    private final AdminCatalogService adminCatalogService;

    @GetMapping("/categories")
    public List<CategoryResponse> listCategories() {
        return adminCatalogService.listAllCategories();
    }

    @PostMapping("/categories")
    public ResponseEntity<CategoryResponse> createCategory(@Valid @RequestBody CategoryRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(adminCatalogService.createCategory(request));
    }

    @PutMapping("/categories/{id}")
    public CategoryResponse updateCategory(
            @PathVariable UUID id,
            @Valid @RequestBody CategoryRequest request) {
        return adminCatalogService.updateCategory(id, request);
    }

    @DeleteMapping("/categories/{id}")
    public ResponseEntity<Void> deactivateCategory(@PathVariable UUID id) {
        adminCatalogService.deactivateCategory(id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/services")
    public PageResponse<ServiceResponse> listServices(
            @RequestParam(required = false) UUID categoryId,
            @RequestParam(required = false) String q,
            @RequestParam(required = false) Boolean active,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return adminCatalogService.listAllServices(categoryId, q, active, page, size);
    }

    @PostMapping("/services")
    public ResponseEntity<ServiceResponse> createService(@Valid @RequestBody ServiceRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(adminCatalogService.createService(request));
    }

    @PutMapping("/services/{id}")
    public ServiceResponse updateService(
            @PathVariable UUID id,
            @Valid @RequestBody ServiceRequest request) {
        return adminCatalogService.updateService(id, request);
    }

    @DeleteMapping("/services/{id}")
    public ResponseEntity<Void> deactivateService(@PathVariable UUID id) {
        adminCatalogService.deactivateService(id);
        return ResponseEntity.noContent().build();
    }
}
