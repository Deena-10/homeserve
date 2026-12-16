package com.homeserve.user.service;

import com.homeserve.user.dto.UpdateProfileRequest;
import com.homeserve.user.dto.UserProfileResponse;
import com.homeserve.user.entity.UserProfile;
import com.homeserve.user.exception.ResourceNotFoundException;
import com.homeserve.user.repository.UserProfileRepository;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Locale;
import java.util.UUID;

@Service
public class UserProfileService {

    private final UserProfileRepository userProfileRepository;
    private final LazyProfileCreator lazyProfileCreator;

    public UserProfileService(
            UserProfileRepository userProfileRepository,
            LazyProfileCreator lazyProfileCreator) {
        this.userProfileRepository = userProfileRepository;
        this.lazyProfileCreator = lazyProfileCreator;
    }

    @Transactional
    public UserProfileResponse getOrCreateProfile(Jwt jwt) {
        return UserProfileResponse.from(ensureProfileEntity(jwt));
    }

    @Transactional
    public UserProfile ensureProfileEntity(Jwt jwt) {
        UUID userId = parseUserId(jwt);
        return userProfileRepository.findById(userId)
                .or(() -> {
                    String name = sanitizeName(jwt.getClaimAsString("name"));
                    String email = sanitizeEmail(jwt.getClaimAsString("email"));
                    return lazyProfileCreator.tryCreate(userId, name, email)
                            .or(() -> userProfileRepository.findById(userId));
                })
                .orElseThrow(() -> new ResourceNotFoundException("User profile not found"));
    }

    @Transactional
    public UserProfileResponse updateProfile(Jwt jwt, UpdateProfileRequest request) {
        UserProfile profile = ensureProfileEntity(jwt);
        profile.setName(request.name());
        profile.setPhone(request.phone());
        profile.setPhotoUrl(request.photoUrl());
        return UserProfileResponse.from(userProfileRepository.saveAndFlush(profile));
    }

    @Transactional(readOnly = true)
    public UserProfileResponse getInternalUser(UUID userId) {
        return userProfileRepository.findById(userId)
                .map(UserProfileResponse::from)
                .orElseThrow(() -> new ResourceNotFoundException("User profile not found"));
    }

    public static UUID parseUserId(Jwt jwt) {
        try {
            return UUID.fromString(jwt.getSubject());
        } catch (IllegalArgumentException | NullPointerException ex) {
            throw new IllegalArgumentException("Invalid JWT subject", ex);
        }
    }

    private String sanitizeName(String rawName) {
        if (rawName == null || rawName.isBlank()) {
            return "User";
        }
        String trimmed = rawName.trim();
        return trimmed.length() > 120 ? trimmed.substring(0, 120) : trimmed;
    }

    private String sanitizeEmail(String rawEmail) {
        if (rawEmail == null || rawEmail.isBlank()) {
            return "";
        }
        String normalized = rawEmail.trim().toLowerCase(Locale.ROOT);
        return normalized.length() > 255 ? normalized.substring(0, 255) : normalized;
    }
}
