package com.homeserve.user.service;

import com.homeserve.user.dto.AddressRequest;
import com.homeserve.user.dto.AddressResponse;
import com.homeserve.user.entity.Address;
import com.homeserve.user.entity.UserProfile;
import com.homeserve.user.exception.ResourceNotFoundException;
import com.homeserve.user.repository.AddressRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.oauth2.jwt.Jwt;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AddressServiceTest {

    @Mock
    private AddressRepository addressRepository;

    @Mock
    private UserProfileService userProfileService;

    @InjectMocks
    private AddressService addressService;

    private Jwt buildJwt(UUID userId) {
        return Jwt.withTokenValue("token")
                .header("alg", "HS256")
                .subject(userId.toString())
                .claim("name", "Customer")
                .claim("email", "customer@example.com")
                .claim("role", "CUSTOMER")
                .issuedAt(Instant.now())
                .expiresAt(Instant.now().plusSeconds(300))
                .build();
    }

    private AddressRequest sampleRequest(boolean isDefault) {
        return new AddressRequest(
                "Home",
                "12 Anna Salai",
                "Guindy",
                "Chennai",
                "Tamil Nadu",
                "600032",
                13.0067,
                80.2206,
                isDefault);
    }

    @Test
    void firstAddressAutomaticallyBecomesDefault() {
        UUID userId = UUID.randomUUID();
        when(userProfileService.ensureProfileEntity(any())).thenReturn(new UserProfile(userId, "Customer", "c@e.com"));
        when(addressRepository.countByUserId(userId)).thenReturn(0L);
        when(addressRepository.saveAndFlush(any(Address.class))).thenAnswer(inv -> inv.getArgument(0));

        AddressResponse created = addressService.createAddress(buildJwt(userId), sampleRequest(false));

        assertThat(created.isDefault()).isTrue();
    }

    @Test
    void creatingSecondDefaultClearsExistingDefault() {
        UUID userId = UUID.randomUUID();
        when(userProfileService.ensureProfileEntity(any())).thenReturn(new UserProfile(userId, "Customer", "c@e.com"));
        when(addressRepository.countByUserId(userId)).thenReturn(1L);
        when(addressRepository.saveAndFlush(any(Address.class))).thenAnswer(inv -> inv.getArgument(0));

        AddressResponse created = addressService.createAddress(buildJwt(userId), sampleRequest(true));

        verify(addressRepository).clearDefaultForUser(userId);
        assertThat(created.isDefault()).isTrue();
    }

    @Test
    void deletingDefaultPromotesAnotherAddress() {
        UUID userId = UUID.randomUUID();
        Address primary = new Address(userId, "Home", "12 Main St", null, "Chennai", "TN", "600001", null, null, true);
        Address secondary = new Address(userId, "Work", "45 OMR", null, "Chennai", "TN", "600096", null, null, false);

        when(addressRepository.findByIdAndUserId(primary.getId(), userId)).thenReturn(Optional.of(primary));
        when(addressRepository.findFirstByUserIdOrderByCreatedAtAsc(userId)).thenReturn(Optional.of(secondary));

        addressService.deleteAddress(userId, primary.getId());

        verify(addressRepository).delete(primary);
        assertThat(secondary.isDefaultAddress()).isTrue();
        verify(addressRepository).saveAndFlush(secondary);
    }

    @Test
    void accessingAnotherUsersAddressThrowsNotFound() {
        UUID ownerId = UUID.randomUUID();
        UUID otherId = UUID.randomUUID();
        UUID addressId = UUID.randomUUID();
        when(addressRepository.findByIdAndUserId(addressId, otherId)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> addressService.updateAddress(otherId, addressId, sampleRequest(false)))
                .isInstanceOf(ResourceNotFoundException.class);
        assertThatThrownBy(() -> addressService.getInternalAddress(addressId, ownerId))
                .isInstanceOf(ResourceNotFoundException.class);
    }
}
