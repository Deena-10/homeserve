package com.homeserve.user.service;

import com.homeserve.user.dto.PageResponse;
import com.homeserve.user.dto.ProviderAvailabilitySlotDto;
import com.homeserve.user.dto.ProviderServiceDto;
import com.homeserve.user.dto.PublicProviderDetailResponse;
import com.homeserve.user.dto.PublicProviderSummaryResponse;
import com.homeserve.user.entity.ProviderProfile;
import com.homeserve.user.entity.ProviderService;
import com.homeserve.user.entity.VerificationStatus;
import com.homeserve.user.exception.ResourceNotFoundException;
import com.homeserve.user.repository.ProviderAvailabilityRepository;
import com.homeserve.user.repository.ProviderProfileRepository;
import com.homeserve.user.repository.ProviderServiceRepository;
import jakarta.persistence.criteria.Predicate;
import jakarta.persistence.criteria.Root;
import jakarta.persistence.criteria.Subquery;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class PublicProviderService {

    private final ProviderProfileRepository providerProfileRepository;
    private final ProviderServiceRepository providerServiceRepository;
    private final ProviderAvailabilityRepository providerAvailabilityRepository;

    @Transactional(readOnly = true)
    public PageResponse<PublicProviderSummaryResponse> searchApprovedProviders(
            UUID serviceId,
            String city,
            BigDecimal minRating,
            int page,
            int size) {
        int safePage = Math.max(page, 0);
        int safeSize = Math.min(Math.max(size, 1), 100);
        Pageable pageable = PageRequest.of(
                safePage,
                safeSize,
                Sort.by(Sort.Direction.DESC, "ratingAvg").and(Sort.by(Sort.Direction.ASC, "displayName")));

        Specification<ProviderProfile> spec = (root, cq, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            predicates.add(cb.equal(root.get("verificationStatus"), VerificationStatus.APPROVED));
            if (city != null && !city.isBlank()) {
                String pattern = "%" + city.trim().toLowerCase(Locale.ROOT) + "%";
                predicates.add(cb.like(cb.lower(root.get("city")), pattern));
            }
            if (minRating != null) {
                predicates.add(cb.greaterThanOrEqualTo(root.get("ratingAvg"), minRating));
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

        Page<ProviderProfile> profiles = providerProfileRepository.findAll(spec, pageable);
        List<UUID> providerIds = profiles.getContent().stream().map(ProviderProfile::getId).toList();
        Map<UUID, List<ProviderServiceDto>> servicesByProvider = providerIds.isEmpty()
                ? Map.of()
                : providerServiceRepository.findByProviderIdIn(providerIds).stream()
                        .collect(Collectors.groupingBy(
                                ProviderService::getProviderId,
                                Collectors.mapping(ProviderServiceDto::from, Collectors.toList())));

        Page<PublicProviderSummaryResponse> mapped = profiles.map(profile -> PublicProviderSummaryResponse.from(
                profile,
                servicesByProvider.getOrDefault(profile.getId(), List.of())));
        return PageResponse.from(mapped);
    }

    @Transactional(readOnly = true)
    public PublicProviderDetailResponse getApprovedProvider(UUID id) {
        ProviderProfile profile = providerProfileRepository
                .findByIdAndVerificationStatus(id, VerificationStatus.APPROVED)
                .orElseThrow(() -> new ResourceNotFoundException("Provider not found"));
        List<ProviderServiceDto> services = providerServiceRepository.findByProviderId(id).stream()
                .map(ProviderServiceDto::from)
                .toList();
        List<ProviderAvailabilitySlotDto> availability = providerAvailabilityRepository
                .findByProviderIdOrderByDayOfWeekAsc(id).stream()
                .map(ProviderAvailabilitySlotDto::from)
                .toList();
        return PublicProviderDetailResponse.from(profile, services, availability);
    }
}
