package com.homeserve.user.controller;

import com.homeserve.user.dto.PageResponse;
import com.homeserve.user.dto.PublicProviderDetailResponse;
import com.homeserve.user.dto.PublicProviderSummaryResponse;
import com.homeserve.user.service.PublicProviderService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.util.UUID;

@RestController
@RequestMapping("/api/providers")
@RequiredArgsConstructor
public class PublicProviderController {

    private final PublicProviderService publicProviderService;

    @GetMapping
    public PageResponse<PublicProviderSummaryResponse> searchProviders(
            @RequestParam(required = false) UUID serviceId,
            @RequestParam(required = false) String city,
            @RequestParam(required = false) BigDecimal minRating,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return publicProviderService.searchApprovedProviders(serviceId, city, minRating, page, size);
    }

    @GetMapping("/{id}")
    public PublicProviderDetailResponse getProvider(@PathVariable UUID id) {
        return publicProviderService.getApprovedProvider(id);
    }
}
