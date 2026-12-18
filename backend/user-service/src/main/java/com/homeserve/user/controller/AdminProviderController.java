package com.homeserve.user.controller;

import com.homeserve.user.dto.AdminProviderDetailResponse;
import com.homeserve.user.dto.AdminProviderStatsResponse;
import com.homeserve.user.dto.AdminProviderSummaryResponse;
import com.homeserve.user.dto.PageResponse;
import com.homeserve.user.dto.VerifyProviderRequest;
import com.homeserve.user.entity.VerificationStatus;
import com.homeserve.user.service.AdminProviderService;
import com.homeserve.user.service.ProviderOnboardingService;
import com.homeserve.user.service.UserProfileService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/admin/providers")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
public class AdminProviderController {

    private final AdminProviderService adminProviderService;

    @GetMapping
    public PageResponse<AdminProviderSummaryResponse> listProviders(
            @RequestParam(required = false) VerificationStatus status,
            @RequestParam(required = false) UUID serviceId,
            @RequestParam(required = false) String city,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return adminProviderService.listProviders(status, serviceId, city, page, size);
    }

    @GetMapping("/stats")
    public AdminProviderStatsResponse getStats() {
        return adminProviderService.getStats();
    }

    @GetMapping("/{id}")
    public AdminProviderDetailResponse getProvider(@PathVariable UUID id) {
        return adminProviderService.getProviderDetail(id);
    }

    @GetMapping("/{id}/documents/{docId}/file")
    public ResponseEntity<byte[]> downloadDocument(
            @PathVariable UUID id,
            @PathVariable UUID docId) {
        ProviderOnboardingService.DocumentDownload download =
                adminProviderService.downloadProviderDocument(id, docId);
        return ProviderController.buildAttachmentResponse(download);
    }

    @PatchMapping("/{id}/verification")
    public AdminProviderDetailResponse verifyProvider(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID id,
            @Valid @RequestBody VerifyProviderRequest request) {
        UUID reviewerId = UserProfileService.parseUserId(jwt);
        return adminProviderService.verifyProvider(id, reviewerId, request);
    }
}
