package com.homeserve.catalog.service;

import com.homeserve.catalog.dto.CategoryRequest;
import com.homeserve.catalog.dto.CategoryResponse;
import com.homeserve.catalog.dto.PageResponse;
import com.homeserve.catalog.dto.ServiceRequest;
import com.homeserve.catalog.dto.ServiceResponse;
import com.homeserve.catalog.entity.Category;
import com.homeserve.catalog.entity.ServiceItem;
import com.homeserve.catalog.exception.ApiException;
import com.homeserve.catalog.repository.CategoryRepository;
import com.homeserve.catalog.repository.ServiceItemRepository;
import jakarta.persistence.criteria.Predicate;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class AdminCatalogService {

    private final CategoryRepository categoryRepository;
    private final ServiceItemRepository serviceItemRepository;

    @Transactional(readOnly = true)
    public List<CategoryResponse> listAllCategories() {
        return categoryRepository.findAllByOrderByNameAsc().stream()
                .map(CategoryResponse::from)
                .toList();
    }

    @Transactional
    public CategoryResponse createCategory(CategoryRequest request) {
        if (categoryRepository.existsByNameIgnoreCase(request.name())) {
            throw new ApiException(HttpStatus.CONFLICT, "CATEGORY_EXISTS", "Category with this name already exists");
        }
        String slug = SlugGenerator.generateUniqueSlug(request.name(), categoryRepository::existsBySlug);
        boolean active = request.active() == null || request.active();
        Category category = new Category(request.name(), slug, request.description(), request.iconUrl(), active);
        return CategoryResponse.from(categoryRepository.saveAndFlush(category));
    }

    @Transactional
    public CategoryResponse updateCategory(UUID id, CategoryRequest request) {
        Category category = categoryRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "Category not found"));
        if (categoryRepository.existsByNameIgnoreCaseAndIdNot(request.name(), id)) {
            throw new ApiException(HttpStatus.CONFLICT, "CATEGORY_EXISTS", "Category with this name already exists");
        }
        if (!category.getName().equalsIgnoreCase(request.name())) {
            String slug = SlugGenerator.generateUniqueSlug(
                    request.name(), candidate -> categoryRepository.existsBySlugAndIdNot(candidate, id));
            category.setSlug(slug);
        }
        category.setName(request.name());
        category.setDescription(request.description());
        category.setIconUrl(request.iconUrl());
        if (request.active() != null) {
            category.setActive(request.active());
        }
        return CategoryResponse.from(categoryRepository.saveAndFlush(category));
    }

    @Transactional
    public void deactivateCategory(UUID id) {
        Category category = categoryRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "Category not found"));
        category.setActive(false);
        categoryRepository.saveAndFlush(category);
    }

    @Transactional(readOnly = true)
    public PageResponse<ServiceResponse> listAllServices(
            UUID categoryId,
            String queryText,
            Boolean active,
            int page,
            int size) {
        int safePage = Math.max(page, 0);
        int safeSize = Math.min(Math.max(size, 1), 100);
        Pageable pageable = PageRequest.of(safePage, safeSize, Sort.by(Sort.Direction.ASC, "name"));

        Specification<ServiceItem> spec = (root, cq, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (categoryId != null) {
                predicates.add(cb.equal(root.get("category").get("id"), categoryId));
            }
            if (active != null) {
                predicates.add(cb.equal(root.get("active"), active));
            }
            if (queryText != null && !queryText.isBlank()) {
                String pattern = "%" + queryText.trim().toLowerCase(Locale.ROOT) + "%";
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("name")), pattern),
                        cb.like(cb.lower(cb.coalesce(root.get("description"), "")), pattern)));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };

        return PageResponse.from(serviceItemRepository.findAll(spec, pageable).map(ServiceResponse::from));
    }

    @Transactional
    public ServiceResponse createService(ServiceRequest request) {
        Category category = categoryRepository.findById(request.categoryId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "Category not found"));
        boolean active = request.active() == null || request.active();
        ServiceItem service = new ServiceItem(
                category,
                request.name(),
                request.description(),
                request.pricingType(),
                request.basePrice(),
                request.unit(),
                request.durationMinutes(),
                active);
        return ServiceResponse.from(serviceItemRepository.saveAndFlush(service));
    }

    @Transactional
    public ServiceResponse updateService(UUID id, ServiceRequest request) {
        ServiceItem service = serviceItemRepository.findWithCategoryById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "Service not found"));
        Category category = categoryRepository.findById(request.categoryId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "Category not found"));
        service.setCategory(category);
        service.setName(request.name());
        service.setDescription(request.description());
        service.setPricingType(request.pricingType());
        service.setBasePrice(request.basePrice());
        service.setUnit(request.unit());
        service.setDurationMinutes(request.durationMinutes());
        if (request.active() != null) {
            service.setActive(request.active());
        }
        return ServiceResponse.from(serviceItemRepository.saveAndFlush(service));
    }

    @Transactional
    public void deactivateService(UUID id) {
        ServiceItem service = serviceItemRepository.findWithCategoryById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "Service not found"));
        service.setActive(false);
        serviceItemRepository.saveAndFlush(service);
    }
}
