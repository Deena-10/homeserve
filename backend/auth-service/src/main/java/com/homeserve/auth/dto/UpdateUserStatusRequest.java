package com.homeserve.auth.dto;

import com.homeserve.auth.entity.AccountStatus;
import jakarta.validation.constraints.NotNull;

public record UpdateUserStatusRequest(
        @NotNull(message = "Status is required")
        AccountStatus status
) {
}
