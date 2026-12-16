package com.homeserve.auth.dto;

import java.util.UUID;

public record InternalUserResponse(
        UUID id,
        String name,
        String email,
        String phone
) {
}
