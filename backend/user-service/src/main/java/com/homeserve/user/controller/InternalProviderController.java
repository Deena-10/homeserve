package com.homeserve.user.controller;

import com.homeserve.user.dto.InternalProviderResponse;
import com.homeserve.user.dto.ProviderRatingSummaryResponse;
import com.homeserve.user.dto.UpdateProviderRatingRequest;
import com.homeserve.user.service.InternalProviderService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/internal/providers")
@RequiredArgsConstructor
public class InternalProviderController {

    private final InternalProviderService internalProviderService;

    @GetMapping("/{id}")
    public InternalProviderResponse getProvider(@PathVariable UUID id) {
        return internalProviderService.getProvider(id);
    }

    @PatchMapping("/{id}/rating")
    public ProviderRatingSummaryResponse updateRating(
            @PathVariable UUID id,
            @Valid @RequestBody UpdateProviderRatingRequest request) {
        return internalProviderService.recordRating(id, request.rating());
    }
}
