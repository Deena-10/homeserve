package com.homeserve.user.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import com.homeserve.user.entity.Address;

import java.time.Instant;
import java.util.UUID;

public record AddressResponse(
        UUID id,
        UUID userId,
        String label,
        String line1,
        String line2,
        String city,
        String state,
        String pincode,
        Double latitude,
        Double longitude,
        @JsonProperty("isDefault")
        boolean isDefault,
        Instant createdAt
) {
    public static AddressResponse from(Address address) {
        return new AddressResponse(
                address.getId(),
                address.getUserId(),
                address.getLabel(),
                address.getLine1(),
                address.getLine2(),
                address.getCity(),
                address.getState(),
                address.getPincode(),
                address.getLatitude(),
                address.getLongitude(),
                address.isDefaultAddress(),
                address.getCreatedAt()
        );
    }
}
