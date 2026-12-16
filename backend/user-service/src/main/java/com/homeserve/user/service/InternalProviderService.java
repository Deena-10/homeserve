package com.homeserve.user.service;

import com.homeserve.user.dto.InternalProviderResponse;
import com.homeserve.user.dto.ProviderRatingSummaryResponse;
import com.homeserve.user.entity.ProviderProfile;
import com.homeserve.user.entity.ProviderService;
import com.homeserve.user.exception.ResourceNotFoundException;
import com.homeserve.user.repository.ProviderProfileRepository;
import com.homeserve.user.repository.ProviderServiceRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class InternalProviderService {

    private final ProviderProfileRepository providerProfileRepository;
    private final ProviderServiceRepository providerServiceRepository;

    @Transactional(readOnly = true)
    public InternalProviderResponse getProvider(UUID id) {
        ProviderProfile profile = providerProfileRepository.findById(id)
                .or(() -> providerProfileRepository.findByUserId(id))
                .orElseThrow(() -> new ResourceNotFoundException("Provider not found"));
        List<UUID> offeredServiceIds = providerServiceRepository.findByProviderId(profile.getId()).stream()
                .map(ProviderService::getServiceId)
                .toList();
        return new InternalProviderResponse(
                profile.getId(),
                profile.getUserId(),
                profile.getDisplayName(),
                profile.getCity(),
                profile.getVerificationStatus(),
                profile.isOnline(),
                offeredServiceIds);
    }

    @Transactional
    public ProviderRatingSummaryResponse recordRating(UUID id, int rating) {
        ProviderProfile profile = providerProfileRepository.findById(id)
                .or(() -> providerProfileRepository.findByUserId(id))
                .orElseThrow(() -> new ResourceNotFoundException("Provider not found"));
        int updated = providerProfileRepository.recordRating(profile.getId(), rating);
        if (updated == 0) {
            throw new ResourceNotFoundException("Provider not found");
        }
        ProviderProfile refreshed = providerProfileRepository.findById(profile.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Provider not found"));
        return new ProviderRatingSummaryResponse(
                refreshed.getId(),
                refreshed.getRatingAvg(),
                refreshed.getRatingCount());
    }
}
