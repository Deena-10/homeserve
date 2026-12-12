package com.homeserve.user.service;

import com.homeserve.user.dto.AddressRequest;
import com.homeserve.user.dto.AddressResponse;
import com.homeserve.user.entity.Address;
import com.homeserve.user.exception.ResourceNotFoundException;
import com.homeserve.user.repository.AddressRepository;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
public class AddressService {

    private final AddressRepository addressRepository;
    private final UserProfileService userProfileService;

    public AddressService(
            AddressRepository addressRepository,
            UserProfileService userProfileService) {
        this.addressRepository = addressRepository;
        this.userProfileService = userProfileService;
    }

    @Transactional(readOnly = true)
    public List<AddressResponse> listAddresses(UUID userId) {
        return addressRepository.findByUserIdOrderByDefaultAddressDescCreatedAtAsc(userId)
                .stream()
                .map(AddressResponse::from)
                .toList();
    }

    @Transactional
    public AddressResponse createAddress(Jwt jwt, AddressRequest request) {
        UUID userId = UserProfileService.parseUserId(jwt);
        userProfileService.ensureProfileEntity(jwt);

        long existingCount = addressRepository.countByUserId(userId);
        boolean shouldBeDefault = existingCount == 0 || request.isDefault();

        if (shouldBeDefault && existingCount > 0) {
            addressRepository.clearDefaultForUser(userId);
        }

        Address address = new Address(
                userId,
                request.label(),
                request.line1(),
                request.line2(),
                request.city(),
                request.state(),
                request.pincode(),
                request.latitude(),
                request.longitude(),
                shouldBeDefault
        );
        return AddressResponse.from(addressRepository.saveAndFlush(address));
    }

    @Transactional
    public AddressResponse updateAddress(UUID userId, UUID addressId, AddressRequest request) {
        Address existing = addressRepository.findByIdAndUserId(addressId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Address not found"));

        boolean wasDefault = existing.isDefaultAddress();
        boolean targetDefault = request.isDefault();

        if (targetDefault && !wasDefault) {
            addressRepository.clearDefaultForUser(userId);
            existing = addressRepository.findByIdAndUserId(addressId, userId)
                    .orElseThrow(() -> new ResourceNotFoundException("Address not found"));
        } else if (!targetDefault && wasDefault) {
            var other = addressRepository.findFirstByUserIdAndIdNotOrderByCreatedAtAsc(userId, addressId);
            if (other.isPresent()) {
                existing.setDefaultAddress(false);
                addressRepository.saveAndFlush(existing);
                Address replacement = other.get();
                replacement.setDefaultAddress(true);
                addressRepository.saveAndFlush(replacement);
            } else {
                // Keep the sole remaining address as default
                targetDefault = true;
            }
        }

        existing.setLabel(request.label());
        existing.setLine1(request.line1());
        existing.setLine2(request.line2());
        existing.setCity(request.city());
        existing.setState(request.state());
        existing.setPincode(request.pincode());
        existing.setLatitude(request.latitude());
        existing.setLongitude(request.longitude());
        existing.setDefaultAddress(targetDefault);

        return AddressResponse.from(addressRepository.saveAndFlush(existing));
    }

    @Transactional
    public void deleteAddress(UUID userId, UUID addressId) {
        Address existing = addressRepository.findByIdAndUserId(addressId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Address not found"));
        boolean wasDefault = existing.isDefaultAddress();

        addressRepository.delete(existing);
        addressRepository.flush();

        if (wasDefault) {
            addressRepository.findFirstByUserIdOrderByCreatedAtAsc(userId).ifPresent(next -> {
                next.setDefaultAddress(true);
                addressRepository.saveAndFlush(next);
            });
        }
    }

    @Transactional(readOnly = true)
    public AddressResponse getInternalAddress(UUID addressId, UUID userId) {
        return addressRepository.findByIdAndUserId(addressId, userId)
                .map(AddressResponse::from)
                .orElseThrow(() -> new ResourceNotFoundException("Address not found"));
    }
}
