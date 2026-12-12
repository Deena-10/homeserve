package com.homeserve.user.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record AddressRequest(
        @NotBlank(message = "Label is required")
        @Size(min = 1, max = 50, message = "Label must be between 1 and 50 characters")
        String label,

        @NotBlank(message = "Address line 1 is required")
        @Size(min = 3, max = 200, message = "Address line 1 must be between 3 and 200 characters")
        String line1,

        @Size(max = 200, message = "Address line 2 must be at most 200 characters")
        String line2,

        @NotBlank(message = "City is required")
        @Size(min = 2, max = 100, message = "City must be between 2 and 100 characters")
        String city,

        @NotBlank(message = "State is required")
        @Size(min = 2, max = 100, message = "State must be between 2 and 100 characters")
        String state,

        @NotBlank(message = "Pincode is required")
        @Pattern(regexp = "^[0-9]{6}$", message = "Pincode must be exactly 6 digits")
        String pincode,

        @DecimalMin(value = "-90.0", message = "Latitude must be >= -90.0")
        @DecimalMax(value = "90.0", message = "Latitude must be <= 90.0")
        Double latitude,

        @DecimalMin(value = "-180.0", message = "Longitude must be >= -180.0")
        @DecimalMax(value = "180.0", message = "Longitude must be <= 180.0")
        Double longitude,

        @JsonProperty("isDefault")
        boolean isDefault
) {
    public AddressRequest {
        label = label == null ? null : label.trim();
        line1 = line1 == null ? null : line1.trim();
        line2 = line2 == null || line2.isBlank() ? null : line2.trim();
        city = city == null ? null : city.trim();
        state = state == null ? null : state.trim();
        pincode = pincode == null ? null : pincode.trim();
    }
}
