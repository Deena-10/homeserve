package com.homeserve.user.service;

import com.homeserve.user.client.CatalogClient;
import com.homeserve.user.entity.ProviderProfile;
import com.homeserve.user.entity.ProviderService;
import com.homeserve.user.entity.VerificationStatus;
import com.homeserve.user.repository.ProviderAvailabilityRepository;
import com.homeserve.user.repository.ProviderDocumentRepository;
import com.homeserve.user.repository.ProviderProfileRepository;
import com.homeserve.user.repository.ProviderServiceRepository;
import com.homeserve.user.repository.ProviderVerificationEventRepository;
import com.homeserve.user.storage.DocumentStorage;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ProviderServiceNameEnrichmentTest {

    @Mock
    private ProviderProfileRepository providerProfileRepository;
    @Mock
    private ProviderServiceRepository providerServiceRepository;
    @Mock
    private ProviderDocumentRepository providerDocumentRepository;
    @Mock
    private ProviderAvailabilityRepository providerAvailabilityRepository;
    @Mock
    private ProviderVerificationEventRepository providerVerificationEventRepository;
    @Mock
    private UserProfileService userProfileService;
    @Mock
    private CatalogClient catalogClient;
    @Mock
    private DocumentStorage documentStorage;

    @Test
    void providerProfileResolvesKnownAndUnknownServiceNamesInOneBatchCall() {
        ProviderOnboardingService service = new ProviderOnboardingService(
                providerProfileRepository,
                providerServiceRepository,
                providerDocumentRepository,
                providerAvailabilityRepository,
                providerVerificationEventRepository,
                new ProviderVerificationValidator(providerServiceRepository, providerDocumentRepository),
                userProfileService,
                catalogClient,
                documentStorage,
                10,
                5_242_880L);

        UUID userId = UUID.randomUUID();
        ProviderProfile profile = new ProviderProfile(
                userId, "Ravi Electricals", "Bio", 5, "Chennai", 15, null, null);
        UUID knownId = UUID.randomUUID();
        UUID unknownId = UUID.randomUUID();

        when(providerProfileRepository.findByUserId(userId)).thenReturn(Optional.of(profile));
        when(providerServiceRepository.findByProviderId(profile.getId())).thenReturn(List.of(
                new ProviderService(profile.getId(), knownId, new BigDecimal("350.00")),
                new ProviderService(profile.getId(), unknownId, null)));
        when(providerDocumentRepository.findByProviderIdOrderByCreatedAtDesc(profile.getId())).thenReturn(List.of());
        when(providerAvailabilityRepository.findByProviderIdOrderByDayOfWeekAsc(profile.getId()))
                .thenReturn(List.of());
        when(catalogClient.getServiceSummaries(anyCollection())).thenReturn(Map.of(
                knownId, new CatalogClient.CatalogServiceItem(knownId, "Ceiling Fan Repair", "Electrical", true)));

        var response = service.getMyProfile(userId);

        assertThat(response.services()).hasSize(2);
        assertThat(response.services().get(0).serviceName()).isEqualTo("Ceiling Fan Repair");
        assertThat(response.services().get(0).categoryName()).isEqualTo("Electrical");
        assertThat(response.services().get(1).serviceName()).isEqualTo("Unavailable service");
        assertThat(response.services().get(1).categoryName()).isNull();
        verify(catalogClient, times(1)).getServiceSummaries(anyCollection());
    }

    @Test
    @SuppressWarnings("unchecked")
    void publicProviderResponsesFallBackWhenCatalogFails() {
        PublicProviderService publicService = new PublicProviderService(
                providerProfileRepository,
                providerServiceRepository,
                providerAvailabilityRepository,
                catalogClient);

        ProviderProfile profile = new ProviderProfile(
                UUID.randomUUID(), "CoolAir Experts", "AC Tech", 7, "Chennai", 15, null, null);
        profile.setVerificationStatus(VerificationStatus.APPROVED);
        UUID serviceId = UUID.randomUUID();

        when(providerProfileRepository.findAll(any(Specification.class), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(profile)));
        when(providerProfileRepository.findByIdAndVerificationStatus(profile.getId(), VerificationStatus.APPROVED))
                .thenReturn(Optional.of(profile));
        when(providerServiceRepository.findByProviderIdIn(List.of(profile.getId())))
                .thenReturn(List.of(new ProviderService(profile.getId(), serviceId, new BigDecimal("499.00"))));
        when(providerServiceRepository.findByProviderId(profile.getId()))
                .thenReturn(List.of(new ProviderService(profile.getId(), serviceId, new BigDecimal("499.00"))));
        when(providerAvailabilityRepository.findByProviderIdOrderByDayOfWeekAsc(profile.getId()))
                .thenReturn(List.of());
        when(catalogClient.getServiceSummaries(anyCollection()))
                .thenThrow(new RuntimeException("Catalog timeout"));

        var listPage = publicService.searchApprovedProviders(null, null, null, 0, 20);
        assertThat(listPage.content()).hasSize(1);
        assertThat(listPage.content().get(0).services().get(0).serviceName()).isEqualTo("Unavailable service");

        var detail = publicService.getApprovedProvider(profile.getId());
        assertThat(detail.services().get(0).serviceName()).isEqualTo("Unavailable service");
    }
}
