package com.homeserve.user.service;

import com.homeserve.user.client.CatalogClient;
import com.homeserve.user.dto.AdminProviderDetailResponse;
import com.homeserve.user.dto.AdminProviderSummaryResponse;
import com.homeserve.user.dto.PageResponse;
import com.homeserve.user.dto.ProviderAvailabilitySlotDto;
import com.homeserve.user.dto.ProviderDocumentDto;
import com.homeserve.user.dto.ProviderServiceDto;
import com.homeserve.user.dto.VerifyProviderRequest;
import com.homeserve.user.entity.DocumentStatus;
import com.homeserve.user.entity.DocumentType;
import com.homeserve.user.entity.ProviderDocument;
import com.homeserve.user.entity.ProviderProfile;
import com.homeserve.user.entity.VerificationStatus;
import com.homeserve.user.exception.ApiException;
import com.homeserve.user.exception.ResourceNotFoundException;
import com.homeserve.user.repository.ProviderAvailabilityRepository;
import com.homeserve.user.repository.ProviderDocumentRepository;
import com.homeserve.user.repository.ProviderProfileRepository;
import com.homeserve.user.repository.ProviderServiceRepository;
import com.homeserve.user.storage.DocumentStorage;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class AdminProviderService {

    private final ProviderProfileRepository providerProfileRepository;
    private final ProviderServiceRepository providerServiceRepository;
    private final ProviderDocumentRepository providerDocumentRepository;
    private final ProviderAvailabilityRepository providerAvailabilityRepository;
    private final DocumentStorage documentStorage;
    private final CatalogClient catalogClient;

    @Transactional(readOnly = true)
    public PageResponse<AdminProviderSummaryResponse> listProviders(
            VerificationStatus status,
            int page,
            int size) {
        int safePage = Math.max(page, 0);
        int safeSize = Math.min(Math.max(size, 1), 100);
        Pageable pageable = PageRequest.of(safePage, safeSize, Sort.by(Sort.Direction.ASC, "createdAt"));

        Page<ProviderProfile> result = status == null
                ? providerProfileRepository.findAll(pageable)
                : providerProfileRepository.findByVerificationStatus(status, pageable);

        List<UUID> providerIds = result.getContent().stream().map(ProviderProfile::getId).toList();
        Map<UUID, List<ProviderServiceDto>> servicesByProvider = providerIds.isEmpty()
                ? Map.of()
                : ProviderServiceDto.enrichByProvider(
                        providerServiceRepository.findByProviderIdIn(providerIds), catalogClient);

        return PageResponse.from(result.map(profile -> AdminProviderSummaryResponse.from(
                profile,
                servicesByProvider.getOrDefault(profile.getId(), List.of()))));
    }

    @Transactional(readOnly = true)
    public AdminProviderDetailResponse getProviderDetail(UUID providerId) {
        ProviderProfile profile = providerProfileRepository.findById(providerId)
                .orElseThrow(() -> new ResourceNotFoundException("Provider not found"));
        return buildDetail(profile);
    }

    @Transactional(readOnly = true)
    public ProviderOnboardingService.DocumentDownload downloadProviderDocument(UUID providerId, UUID docId) {
        if (!providerProfileRepository.existsById(providerId)) {
            throw new ResourceNotFoundException("Provider not found");
        }
        ProviderDocument doc = providerDocumentRepository.findByIdAndProviderId(docId, providerId)
                .orElseThrow(() -> new ResourceNotFoundException("Document not found"));
        byte[] bytes = documentStorage.load(doc.getObjectKey());
        return new ProviderOnboardingService.DocumentDownload(doc.getOriginalName(), doc.getContentType(), bytes);
    }

    @Transactional
    public AdminProviderDetailResponse verifyProvider(
            UUID providerId,
            UUID reviewerId,
            VerifyProviderRequest request) {
        ProviderProfile profile = providerProfileRepository.findById(providerId)
                .orElseThrow(() -> new ResourceNotFoundException("Provider not found"));

        VerificationStatus targetStatus = request.status();
        if (targetStatus == VerificationStatus.PENDING) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "INVALID_STATUS",
                    "Target verification status must be APPROVED, REJECTED, or SUSPENDED");
        }

        if ((targetStatus == VerificationStatus.REJECTED || targetStatus == VerificationStatus.SUSPENDED)
                && (request.remarks() == null || request.remarks().isBlank())) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "REMARKS_REQUIRED",
                    "Remarks are required when rejecting or suspending a provider");
        }

        if (targetStatus == VerificationStatus.APPROVED) {
            validateReadyForApproval(profile);
        } else {
            profile.setOnline(false);
        }

        Instant now = Instant.now();
        profile.setVerificationStatus(targetStatus);
        profile.setReviewedBy(reviewerId);
        profile.setReviewedAt(now);
        profile.setReviewRemarks(request.remarks());
        ProviderProfile saved = providerProfileRepository.saveAndFlush(profile);

        List<ProviderDocument> docs = providerDocumentRepository.findByProviderIdOrderByCreatedAtDesc(providerId);
        DocumentStatus docTarget = targetStatus == VerificationStatus.APPROVED
                ? DocumentStatus.APPROVED
                : DocumentStatus.REJECTED;
        for (ProviderDocument doc : docs) {
            if (doc.getStatus() == DocumentStatus.PENDING || targetStatus != VerificationStatus.APPROVED) {
                doc.setStatus(docTarget);
                doc.setReviewedBy(reviewerId);
                doc.setReviewedAt(now);
                doc.setRemarks(request.remarks());
            }
        }
        providerDocumentRepository.saveAllAndFlush(docs);

        return buildDetail(saved);
    }

    private void validateReadyForApproval(ProviderProfile profile) {
        List<String> unmet = new ArrayList<>();
        if (profile.getDisplayName() == null || profile.getDisplayName().isBlank()) {
            unmet.add("Display name is required before approval");
        }
        if (profile.getCity() == null || profile.getCity().isBlank()) {
            unmet.add("City is required before approval");
        }
        if (profile.getBio() == null || profile.getBio().isBlank()) {
            unmet.add("Bio is required before approval");
        }
        if (providerServiceRepository.findByProviderId(profile.getId()).isEmpty()) {
            unmet.add("At least one offered service is required before approval");
        }
        if (!providerDocumentRepository.existsByProviderIdAndDocType(profile.getId(), DocumentType.ID_PROOF)) {
            unmet.add("At least one ID_PROOF document is required before approval");
        }
        if (!unmet.isEmpty()) {
            log.warn("Provider {} failed approval checklist: {}", profile.getId(), unmet);
            String message = unmet.size() == 1
                    ? unmet.get(0)
                    : "Provider onboarding is incomplete: " + String.join("; ", unmet);
            throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "PROFILE_INCOMPLETE", message, unmet);
        }
    }

    private AdminProviderDetailResponse buildDetail(ProviderProfile profile) {
        UUID providerId = profile.getId();
        List<ProviderServiceDto> services = ProviderServiceDto.enrich(
                providerServiceRepository.findByProviderId(providerId), catalogClient);
        List<ProviderDocumentDto> documents = providerDocumentRepository
                .findByProviderIdOrderByCreatedAtDesc(providerId).stream()
                .map(ProviderDocumentDto::from)
                .toList();
        List<ProviderAvailabilitySlotDto> availability = providerAvailabilityRepository
                .findByProviderIdOrderByDayOfWeekAsc(providerId).stream()
                .map(ProviderAvailabilitySlotDto::from)
                .toList();
        return AdminProviderDetailResponse.from(profile, services, documents, availability);
    }
}
