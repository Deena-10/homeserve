package com.homeserve.user.dto;

import jakarta.validation.constraints.NotNull;

public record ToggleOnlineRequest(
        @NotNull(message = "Online flag is required")
        Boolean online
) {
}
