package com.homeserve.catalog.service;

import com.homeserve.catalog.dto.CategoryRequest;
import com.homeserve.catalog.dto.ServiceRequest;
import com.homeserve.catalog.entity.Category;
import com.homeserve.catalog.entity.PricingType;
import com.homeserve.catalog.entity.ServiceItem;
import com.homeserve.catalog.exception.ApiException;
import com.homeserve.catalog.repository.CategoryRepository;
import com.homeserve.catalog.repository.ServiceItemRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;

import java.math.BigDecimal;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AdminCatalogServiceTest {

    @Mock
    private CategoryRepository categoryRepository;

    @Mock
    private ServiceItemRepository serviceItemRepository;

    @InjectMocks
    private AdminCatalogService adminCatalogService;

    @Test
    void rejectsDuplicateCategoryNameCaseInsensitively() {
        when(categoryRepository.existsByNameIgnoreCase("Electrician")).thenReturn(true);

        assertThatThrownBy(() -> adminCatalogService.createCategory(
                new CategoryRequest("Electrician", "Desc", null, true)))
                .isInstanceOf(ApiException.class)
                .extracting(ex -> ((ApiException) ex).getStatus())
                .isEqualTo(HttpStatus.CONFLICT);
    }

    @Test
    void deactivateCategorySetsActiveFalseWithoutDeleting() {
        Category category = new Category("Plumber", "plumber", null, null, true);
        when(categoryRepository.findById(category.getId())).thenReturn(Optional.of(category));
        when(categoryRepository.saveAndFlush(any(Category.class))).thenAnswer(inv -> inv.getArgument(0));

        adminCatalogService.deactivateCategory(category.getId());

        assertThat(category.isActive()).isFalse();
        verify(categoryRepository, never()).delete(any());
        verify(categoryRepository).saveAndFlush(category);
    }

    @Test
    void deactivateServiceSetsActiveFalseWithoutDeleting() {
        Category category = new Category("Plumber", "plumber", null, null, true);
        ServiceItem service = new ServiceItem(
                category, "Tap Fix", "Fix tap", PricingType.FIXED, BigDecimal.valueOf(299), "visit", 30, true);
        when(serviceItemRepository.findWithCategoryById(service.getId())).thenReturn(Optional.of(service));
        when(serviceItemRepository.saveAndFlush(any(ServiceItem.class))).thenAnswer(inv -> inv.getArgument(0));

        adminCatalogService.deactivateService(service.getId());

        assertThat(service.isActive()).isFalse();
        verify(serviceItemRepository, never()).delete(any(ServiceItem.class));
        verify(serviceItemRepository).saveAndFlush(service);
    }

    @Test
    void createServiceThrowsNotFoundForUnknownCategory() {
        UUID missingCategoryId = UUID.randomUUID();
        when(categoryRepository.findById(missingCategoryId)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> adminCatalogService.createService(
                new ServiceRequest(missingCategoryId, "Test", null, PricingType.FIXED, BigDecimal.TEN, null, 30, true)))
                .isInstanceOf(ApiException.class)
                .extracting(ex -> ((ApiException) ex).getStatus())
                .isEqualTo(HttpStatus.NOT_FOUND);
    }
}
