package com.homeserve.booking.entity;

import java.util.UUID;

public record AddressSnapshot(
        UUID id,
        String label,
        String line1,
        String line2,
        String city,
        String state,
        String pincode,
        Double latitude,
        Double longitude
) {
}
