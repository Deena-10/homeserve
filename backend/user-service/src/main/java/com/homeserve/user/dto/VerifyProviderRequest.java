package com.homeserve.user.dto;

import com.homeserve.user.entity.VerificationStatus;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record VerifyProviderRequest(
        @NotNull(message = "Verification status is required")
        VerificationStatus status,

        @Size(max = 500, message = "Remarks must be at most 500 characters")
        String remarks
) {
    public VerifyProviderRequest {
        remarks = remarks == null || remarks.isBlank() ? null : remarks.trim();
    }
}
