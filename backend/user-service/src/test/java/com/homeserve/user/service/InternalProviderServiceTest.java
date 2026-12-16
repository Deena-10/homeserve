package com.homeserve.user.service;

import com.homeserve.user.dto.InternalProviderResponse;
import com.homeserve.user.entity.ProviderProfile;
import com.homeserve.user.entity.ProviderService;
import com.homeserve.user.repository.ProviderProfileRepository;
import com.homeserve.user.repository.ProviderServiceRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class InternalProviderServiceTest {

    @Mock
    private ProviderProfileRepository providerProfileRepository;

    @Mock
    private ProviderServiceRepository providerServiceRepository;

    @InjectMocks
    private InternalProviderService internalProviderService;

    @Test
    void looksUpProviderByProfileIdOrUserId() {
        UUID userId = UUID.randomUUID();
        UUID serviceId = UUID.randomUUID();
        ProviderProfile profile = new ProviderProfile(
                userId, "Karthik Care", "Bio text", 4, "Coimbatore", 15, null, null);
        ProviderService offered = new ProviderService(profile.getId(), serviceId, new BigDecimal("499.00"));

        when(providerProfileRepository.findById(userId)).thenReturn(Optional.empty());
        when(providerProfileRepository.findByUserId(userId)).thenReturn(Optional.of(profile));
        when(providerServiceRepository.findByProviderId(profile.getId())).thenReturn(List.of(offered));

        InternalProviderResponse result = internalProviderService.getProvider(userId);
        assertThat(result.id()).isEqualTo(profile.getId());
        assertThat(result.userId()).isEqualTo(userId);
        assertThat(result.city()).isEqualTo("Coimbatore");
        assertThat(result.offeredServiceIds()).containsExactly(serviceId);
    }
}
