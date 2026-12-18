package com.homeserve.user.service;

import com.homeserve.user.client.CatalogClient;
import com.homeserve.user.dto.VerifyProviderRequest;
import com.homeserve.user.entity.DocumentStatus;
import com.homeserve.user.entity.DocumentType;
import com.homeserve.user.entity.ProviderDocument;
import com.homeserve.user.entity.ProviderProfile;
import com.homeserve.user.entity.ProviderService;
import com.homeserve.user.entity.VerificationStatus;
import com.homeserve.user.exception.ApiException;
import com.homeserve.user.repository.ProviderAvailabilityRepository;
import com.homeserve.user.repository.ProviderDocumentRepository;
import com.homeserve.user.repository.ProviderProfileRepository;
import com.homeserve.user.repository.ProviderServiceRepository;
import com.homeserve.user.repository.ProviderVerificationEventRepository;
import com.homeserve.user.storage.DocumentStorage;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AdminProviderServiceTest {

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
    private DocumentStorage documentStorage;

    @Mock
    private CatalogClient catalogClient;

    private AdminProviderService adminProviderService;

    @BeforeEach
    void setUp() {
        ProviderVerificationValidator validator =
                new ProviderVerificationValidator(providerServiceRepository, providerDocumentRepository);
        adminProviderService = new AdminProviderService(
                providerProfileRepository,
                providerServiceRepository,
                providerDocumentRepository,
                providerAvailabilityRepository,
                providerVerificationEventRepository,
                validator,
                documentStorage,
                catalogClient);
    }

    @Test
    void rejectsApprovalWithAllUnmetRequirements() {
        ProviderProfile profile = new ProviderProfile(
                UUID.randomUUID(), " ", " ", 5, " ", 15, null, null);
        when(providerProfileRepository.findById(profile.getId())).thenReturn(Optional.of(profile));
        when(providerServiceRepository.findByProviderId(profile.getId())).thenReturn(List.of());
        when(providerDocumentRepository.existsByProviderIdAndDocType(profile.getId(), DocumentType.ID_PROOF))
                .thenReturn(false);

        assertThatThrownBy(() -> adminProviderService.verifyProvider(
                profile.getId(), UUID.randomUUID(), new VerifyProviderRequest(VerificationStatus.APPROVED, "OK")))
                .isInstanceOf(ApiException.class)
                .satisfies(ex -> {
                    ApiException apiEx = (ApiException) ex;
                    assertThat(apiEx.getStatus()).isEqualTo(HttpStatus.UNPROCESSABLE_ENTITY);
                    assertThat(apiEx.getUnmetRequirements()).containsExactly(
                            "Display name is required before approval",
                            "City is required before approval",
                            "Bio is required before approval",
                            "At least one offered service is required before approval",
                            "At least one ID_PROOF document is required before approval");
                });
    }

    @Test
    void rejectsApprovalWhenOnlyIdProofIsMissing() {
        ProviderProfile profile = new ProviderProfile(
                UUID.randomUUID(), "Ravi", "Experienced electrician", 5, "Chennai", 15, null, null);
        when(providerProfileRepository.findById(profile.getId())).thenReturn(Optional.of(profile));
        when(providerServiceRepository.findByProviderId(profile.getId()))
                .thenReturn(List.of(new ProviderService(profile.getId(), UUID.randomUUID(), null)));
        when(providerDocumentRepository.existsByProviderIdAndDocType(profile.getId(), DocumentType.ID_PROOF))
                .thenReturn(false);

        assertThatThrownBy(() -> adminProviderService.verifyProvider(
                profile.getId(), UUID.randomUUID(), new VerifyProviderRequest(VerificationStatus.APPROVED, "OK")))
                .isInstanceOf(ApiException.class)
                .satisfies(ex -> {
                    ApiException apiEx = (ApiException) ex;
                    assertThat(apiEx.getStatus()).isEqualTo(HttpStatus.UNPROCESSABLE_ENTITY);
                    assertThat(apiEx.getUnmetRequirements()).containsExactly(
                            "At least one ID_PROOF document is required before approval");
                });
    }

    @Test
    void approvesCompleteProviderAndRecordsReviewer() {
        UUID reviewerId = UUID.randomUUID();
        ProviderProfile profile = new ProviderProfile(
                UUID.randomUUID(), "Ravi", "Experienced electrician", 5, "Chennai", 15, null, null);
        ProviderDocument doc = new ProviderDocument(
                UUID.randomUUID(), profile.getId(), DocumentType.ID_PROOF, "k1", "id.pdf", "application/pdf", 128);

        when(providerProfileRepository.findById(profile.getId())).thenReturn(Optional.of(profile));
        when(providerServiceRepository.findByProviderId(profile.getId()))
                .thenReturn(List.of(new ProviderService(profile.getId(), UUID.randomUUID(), null)));
        when(providerDocumentRepository.existsByProviderIdAndDocType(profile.getId(), DocumentType.ID_PROOF))
                .thenReturn(true);
        when(providerProfileRepository.saveAndFlush(any(ProviderProfile.class))).thenAnswer(inv -> inv.getArgument(0));
        when(providerDocumentRepository.findByProviderIdOrderByCreatedAtDesc(profile.getId()))
                .thenReturn(List.of(doc));
        when(providerAvailabilityRepository.findByProviderIdOrderByDayOfWeekAsc(profile.getId()))
                .thenReturn(List.of());

        var result = adminProviderService.verifyProvider(
                profile.getId(), reviewerId, new VerifyProviderRequest(VerificationStatus.APPROVED, "Verified"));

        assertThat(result.verificationStatus()).isEqualTo(VerificationStatus.APPROVED);
        assertThat(result.reviewedBy()).isEqualTo(reviewerId);
        assertThat(doc.getStatus()).isEqualTo(DocumentStatus.APPROVED);
        assertThat(doc.getReviewedBy()).isEqualTo(reviewerId);
    }

    @Test
    void rejectsRejectionWithoutRemarks() {
        ProviderProfile profile = new ProviderProfile(
                UUID.randomUUID(), "Ravi", "Bio", 3, "Chennai", 10, null, null);
        when(providerProfileRepository.findById(profile.getId())).thenReturn(Optional.of(profile));

        assertThatThrownBy(() -> adminProviderService.verifyProvider(
                profile.getId(), UUID.randomUUID(), new VerifyProviderRequest(VerificationStatus.REJECTED, " ")))
                .isInstanceOf(ApiException.class)
                .extracting(ex -> ((ApiException) ex).getErrorCode())
                .isEqualTo("REMARKS_REQUIRED");
    }

    @Test
    void adminListAndDetailResolveNamesAndFallBackOnMissingOrFailedCatalog() {
        ProviderProfile profile = new ProviderProfile(
                UUID.randomUUID(), "Ravi", "Bio", 4, "Chennai", 15, null, null);
        UUID knownId = UUID.randomUUID();
        UUID missingId = UUID.randomUUID();

        when(providerProfileRepository.findAll(any(org.springframework.data.domain.Pageable.class)))
                .thenReturn(new org.springframework.data.domain.PageImpl<>(List.of(profile)));
        when(providerProfileRepository.findById(profile.getId())).thenReturn(Optional.of(profile));
        when(providerServiceRepository.findByProviderIdIn(List.of(profile.getId())))
                .thenReturn(List.of(
                        new ProviderService(profile.getId(), knownId, null),
                        new ProviderService(profile.getId(), missingId, null)));
        when(providerServiceRepository.findByProviderId(profile.getId()))
                .thenReturn(List.of(new ProviderService(profile.getId(), knownId, null)));
        when(providerDocumentRepository.findByProviderIdOrderByCreatedAtDesc(profile.getId())).thenReturn(List.of());
        when(providerAvailabilityRepository.findByProviderIdOrderByDayOfWeekAsc(profile.getId()))
                .thenReturn(List.of());
        when(catalogClient.getServiceSummaries(any()))
                .thenReturn(java.util.Map.of(knownId,
                        new CatalogClient.CatalogServiceItem(knownId, "Tap Repair", "Plumbing", true)));

        var page = adminProviderService.listProviders(null, 0, 20);
        assertThat(page.content().get(0).services().get(0).serviceName()).isEqualTo("Tap Repair");
        assertThat(page.content().get(0).services().get(0).categoryName()).isEqualTo("Plumbing");
        assertThat(page.content().get(0).services().get(1).serviceName()).isEqualTo("Unavailable service");

        when(catalogClient.getServiceSummaries(any())).thenThrow(new RuntimeException("Down"));
        var detail = adminProviderService.getProviderDetail(profile.getId());
        assertThat(detail.services().get(0).serviceName()).isEqualTo("Unavailable service");
    }

    @Test
    void computesProviderVerificationAndOnlineStats() {
        when(providerProfileRepository.count()).thenReturn(7L);
        when(providerProfileRepository.countByVerificationStatus(VerificationStatus.PENDING)).thenReturn(2L);
        when(providerProfileRepository.countByVerificationStatus(VerificationStatus.APPROVED)).thenReturn(3L);
        when(providerProfileRepository.countByVerificationStatus(VerificationStatus.REJECTED)).thenReturn(1L);
        when(providerProfileRepository.countByVerificationStatus(VerificationStatus.SUSPENDED)).thenReturn(1L);
        when(providerProfileRepository.countByOnlineTrue()).thenReturn(2L);

        var stats = adminProviderService.getStats();

        assertThat(stats.totalProviders()).isEqualTo(7L);
        assertThat(stats.onlineCount()).isEqualTo(2L);
        assertThat(stats.byVerificationStatus())
                .containsEntry("PENDING", 2L)
                .containsEntry("APPROVED", 3L)
                .containsEntry("REJECTED", 1L)
                .containsEntry("SUSPENDED", 1L);
    }
}
