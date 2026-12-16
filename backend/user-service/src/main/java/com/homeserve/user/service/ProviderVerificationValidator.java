package com.homeserve.user.service;

import com.homeserve.user.entity.DocumentType;
import com.homeserve.user.entity.ProviderProfile;
import com.homeserve.user.exception.ApiException;
import com.homeserve.user.repository.ProviderDocumentRepository;
import com.homeserve.user.repository.ProviderServiceRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;

@Slf4j
@Component
@RequiredArgsConstructor
public class ProviderVerificationValidator {

    private final ProviderServiceRepository providerServiceRepository;
    private final ProviderDocumentRepository providerDocumentRepository;

    public void validateCompleteForApproval(ProviderProfile profile) {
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
}
