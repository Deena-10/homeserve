package com.homeserve.user.controller;

import com.homeserve.user.dto.ProviderAvailabilityRequest;
import com.homeserve.user.dto.ProviderAvailabilitySlotDto;
import com.homeserve.user.dto.ProviderDocumentDto;
import com.homeserve.user.dto.ProviderProfileRequest;
import com.homeserve.user.dto.ProviderProfileResponse;
import com.homeserve.user.dto.ProviderServiceDto;
import com.homeserve.user.dto.ProviderServicesRequest;
import com.homeserve.user.dto.ToggleOnlineRequest;
import com.homeserve.user.entity.DocumentType;
import com.homeserve.user.service.ProviderOnboardingService;
import com.homeserve.user.service.UserProfileService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/provider")
@RequiredArgsConstructor
@PreAuthorize("hasRole('PROVIDER')")
public class ProviderController {

    private final ProviderOnboardingService providerOnboardingService;

    @GetMapping("/profile")
    public ProviderProfileResponse getProfile(@AuthenticationPrincipal Jwt jwt) {
        return providerOnboardingService.getMyProfile(UserProfileService.parseUserId(jwt));
    }

    @PostMapping("/profile")
    public ResponseEntity<ProviderProfileResponse> createProfile(
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody ProviderProfileRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(providerOnboardingService.createProfile(jwt, request));
    }

    @PutMapping("/profile")
    public ProviderProfileResponse updateProfile(
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody ProviderProfileRequest request) {
        return providerOnboardingService.updateProfile(UserProfileService.parseUserId(jwt), request);
    }

    @PutMapping("/services")
    public List<ProviderServiceDto> updateServices(
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody ProviderServicesRequest request) {
        return providerOnboardingService.updateServices(UserProfileService.parseUserId(jwt), request);
    }

    @PostMapping(value = "/documents", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ProviderDocumentDto> uploadDocument(
            @AuthenticationPrincipal Jwt jwt,
            @RequestParam("docType") DocumentType docType,
            @RequestParam("file") MultipartFile file) {
        ProviderDocumentDto saved = providerOnboardingService.uploadDocument(
                UserProfileService.parseUserId(jwt), docType, file);
        return ResponseEntity.status(HttpStatus.CREATED).body(saved);
    }

    @GetMapping("/documents")
    public List<ProviderDocumentDto> listDocuments(@AuthenticationPrincipal Jwt jwt) {
        return providerOnboardingService.listMyDocuments(UserProfileService.parseUserId(jwt));
    }

    @GetMapping("/documents/{docId}/file")
    public ResponseEntity<byte[]> downloadDocument(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID docId) {
        ProviderOnboardingService.DocumentDownload download = providerOnboardingService.downloadMyDocument(
                UserProfileService.parseUserId(jwt), docId);
        return buildAttachmentResponse(download);
    }

    @DeleteMapping("/documents/{docId}")
    public ResponseEntity<Void> deleteDocument(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID docId) {
        providerOnboardingService.deleteDocument(UserProfileService.parseUserId(jwt), docId);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/verification/resubmit")
    public ProviderProfileResponse resubmitForVerification(@AuthenticationPrincipal Jwt jwt) {
        return providerOnboardingService.resubmitForVerification(UserProfileService.parseUserId(jwt));
    }

    @PutMapping("/availability")
    public List<ProviderAvailabilitySlotDto> updateAvailability(
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody ProviderAvailabilityRequest request) {
        return providerOnboardingService.updateAvailability(UserProfileService.parseUserId(jwt), request);
    }

    @PatchMapping("/online")
    public ProviderProfileResponse toggleOnline(
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody ToggleOnlineRequest request) {
        return providerOnboardingService.toggleOnline(UserProfileService.parseUserId(jwt), request);
    }

    public static ResponseEntity<byte[]> buildAttachmentResponse(ProviderOnboardingService.DocumentDownload download) {
        ContentDisposition disposition = ContentDisposition.attachment()
                .filename(download.filename(), StandardCharsets.UTF_8)
                .build();
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, disposition.toString())
                .header("X-Content-Type-Options", "nosniff")
                .contentType(MediaType.parseMediaType(download.contentType()))
                .contentLength(download.bytes().length)
                .body(download.bytes());
    }
}
