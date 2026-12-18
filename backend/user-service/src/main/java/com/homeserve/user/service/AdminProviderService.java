package com.homeserve.user.service;

import com.homeserve.user.client.CatalogClient;
import com.homeserve.user.dto.AdminProviderDetailResponse;
import com.homeserve.user.dto.AdminProviderStatsResponse;
import com.homeserve.user.dto.AdminProviderSummaryResponse;
import com.homeserve.user.dto.PageResponse;
import com.homeserve.user.dto.ProviderAvailabilitySlotDto;
import com.homeserve.user.dto.ProviderDocumentDto;
import com.homeserve.user.dto.ProviderServiceDto;
import com.homeserve.user.dto.ProviderVerificationEventDto;
import com.homeserve.user.dto.VerifyProviderRequest;
import com.homeserve.user.entity.DocumentStatus;
import com.homeserve.user.entity.ProviderDocument;
import com.homeserve.user.entity.ProviderProfile;
import com.homeserve.user.entity.ProviderService;
import com.homeserve.user.entity.ProviderVerificationEvent;
import com.homeserve.user.entity.VerificationStatus;
import com.homeserve.user.exception.ApiException;
import com.homeserve.user.exception.ResourceNotFoundException;
import com.homeserve.user.repository.ProviderAvailabilityRepository;
import com.homeserve.user.repository.ProviderDocumentRepository;
import com.homeserve.user.repository.ProviderProfileRepository;
import com.homeserve.user.repository.ProviderServiceRepository;
import com.homeserve.user.repository.ProviderVerificationEventRepository;
import com.homeserve.user.storage.DocumentStorage;
import jakarta.persistence.criteria.Predicate;
import jakarta.persistence.criteria.Root;
import jakarta.persistence.criteria.Subquery;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class AdminProviderService {

    private final ProviderProfileRepository providerProfileRepository;
    private final ProviderServiceRepository providerServiceRepository;
    private final ProviderDocumentRepository providerDocumentRepository;
    private final ProviderAvailabilityRepository providerAvailabilityRepository;
    private final ProviderVerificationEventRepository providerVerificationEventRepository;
    private final ProviderVerificationValidator providerVerificationValidator;
    private final DocumentStorage documentStorage;
    private final CatalogClient catalogClient;

    @Transactional(readOnly = true)
    public PageResponse<AdminProviderSummaryResponse> listProviders(
            VerificationStatus status,
            int page,
            int size) {
        return listProviders(status, null, null, page, size);
    }

    @Transactional(readOnly = true)
    public PageResponse<AdminProviderSummaryResponse> listProviders(
            VerificationStatus status,
            UUID serviceId,
            String city,
            int page,
            int size) {
        int safePage = Math.max(page, 0);
        int safeSize = Math.min(Math.max(size, 1), 100);
        Pageable pageable = PageRequest.of(safePage, safeSize, Sort.by(Sort.Direction.ASC, "createdAt"));

        Page<ProviderProfile> result;
        if (serviceId == null && (city == null || city.isBlank())) {
            result = status == null
                    ? providerProfileRepository.findAll(pageable)
                    : providerProfileRepository.findByVerificationStatus(status, pageable);
        } else {
            Specification<ProviderProfile> spec = (root, cq, cb) -> {
                List<Predicate> predicates = new ArrayList<>();
                if (status != null) {
                    predicates.add(cb.equal(root.get("verificationStatus"), status));
                }
                if (city != null && !city.isBlank()) {
                    String pattern = "%" + city.trim().toLowerCase(Locale.ROOT) + "%";
                    predicates.add(cb.like(cb.lower(root.get("city")), pattern));
                }
                if (serviceId != null && cq != null) {
                    Subquery<UUID> subquery = cq.subquery(UUID.class);
                    Root<ProviderService> psRoot = subquery.from(ProviderService.class);
                    subquery.select(psRoot.get("providerId"))
                            .where(cb.and(
                                    cb.equal(psRoot.get("providerId"), root.get("id")),
                                    cb.equal(psRoot.get("serviceId"), serviceId)));
                    predicates.add(cb.exists(subquery));
                }
                return cb.and(predicates.toArray(Predicate[]::new));
            };
            result = providerProfileRepository.findAll(spec, pageable);
        }

        List<UUID> providerIds = result.getContent().stream().map(ProviderProfile::getId).toList();
        Map<UUID, List<ProviderServiceDto>> servicesByProvider = providerIds.isEmpty()
                ? Map.of()
                : ProviderServiceDto.enrichByProvider(
                        providerServiceRepository.findByProviderIdIn(providerIds), catalogClient);
        Set<UUID> resubmittedIds = providerIds.isEmpty()
                ? Set.of()
                : providerVerificationEventRepository.findResubmittedProviderIds(providerIds);

        return PageResponse.from(result.map(profile -> AdminProviderSummaryResponse.from(
                profile,
                profile.getVerificationStatus() == VerificationStatus.PENDING
                        && resubmittedIds.contains(profile.getId()),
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

        VerificationStatus previousStatus = profile.getVerificationStatus();
        if (targetStatus == VerificationStatus.APPROVED) {
            providerVerificationValidator.validateCompleteForApproval(profile);
        } else {
            profile.setOnline(false);
        }

        Instant now = Instant.now();
        profile.setVerificationStatus(targetStatus);
        profile.setReviewedBy(reviewerId);
        profile.setReviewedAt(now);
        profile.setReviewRemarks(request.remarks());
        ProviderProfile saved = providerProfileRepository.saveAndFlush(profile);
        providerVerificationEventRepository.saveAndFlush(new ProviderVerificationEvent(
                saved.getId(), previousStatus, targetStatus, reviewerId, request.remarks()));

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
        List<ProviderVerificationEventDto> history = providerVerificationEventRepository
                .findByProviderIdOrderByCreatedAtAsc(providerId).stream()
                .map(ProviderVerificationEventDto::from)
                .toList();
        return AdminProviderDetailResponse.from(profile, services, documents, availability, history);
    }

    @Transactional(readOnly = true)
    public AdminProviderStatsResponse getStats() {
        long totalProviders = providerProfileRepository.count();
        Map<String, Long> byVerificationStatus = new LinkedHashMap<>();
        for (VerificationStatus status : VerificationStatus.values()) {
            byVerificationStatus.put(status.name(), providerProfileRepository.countByVerificationStatus(status));
        }
        long onlineCount = providerProfileRepository.countByOnlineTrue();
        return new AdminProviderStatsResponse(totalProviders, byVerificationStatus, onlineCount);
    }
}
