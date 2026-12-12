package com.homeserve.user.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record UpdateProfileRequest(
        @NotBlank(message = "Name is required")
        @Size(min = 2, max = 120, message = "Name must be between 2 and 120 characters")
        String name,

        @Pattern(
                regexp = "^(\\+91)?[6-9]\\d{9}$",
                message = "Phone must be a valid 10-digit Indian mobile number")
        String phone,

        @Size(max = 500, message = "Photo URL must be at most 500 characters")
        String photoUrl
) {
    public UpdateProfileRequest {
        name = name == null ? null : name.trim();
        phone = phone == null || phone.isBlank() ? null : phone.trim();
        photoUrl = photoUrl == null || photoUrl.isBlank() ? null : photoUrl.trim();
    }
}
