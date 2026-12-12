package com.homeserve.user.dto;

import com.homeserve.user.entity.UserProfile;

import java.time.Instant;
import java.util.UUID;

public record UserProfileResponse(
        UUID id,
        String name,
        String email,
        String phone,
        String photoUrl,
        Instant createdAt,
        Instant updatedAt
) {
    public static UserProfileResponse from(UserProfile profile) {
        return new UserProfileResponse(
                profile.getId(),
                profile.getName(),
                profile.getEmail(),
                profile.getPhone(),
                profile.getPhotoUrl(),
                profile.getCreatedAt(),
                profile.getUpdatedAt()
        );
    }
}
