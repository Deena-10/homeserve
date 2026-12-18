package com.homeserve.auth.dto;

import com.homeserve.auth.entity.AccountStatus;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record UpdateUserStatusRequest(
        @NotNull(message = "Status is required")
        AccountStatus status,
        @Size(max = 500, message = "Reason must be at most 500 characters")
        String reason
) {
    public UpdateUserStatusRequest(AccountStatus status) {
        this(status, null);
    }
}
