package com.homeserve.user.service;

import com.homeserve.user.dto.UpdateProfileRequest;
import com.homeserve.user.dto.UserProfileResponse;
import com.homeserve.user.entity.UserProfile;
import com.homeserve.user.exception.ResourceNotFoundException;
import com.homeserve.user.repository.UserProfileRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.oauth2.jwt.Jwt;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class UserProfileServiceTest {

    @Mock
    private UserProfileRepository userProfileRepository;

    @Mock
    private LazyProfileCreator lazyProfileCreator;

    @InjectMocks
    private UserProfileService userProfileService;

    private Jwt buildJwt(UUID userId, String name, String email) {
        return Jwt.withTokenValue("token")
                .header("alg", "HS256")
                .subject(userId.toString())
                .claim("name", name)
                .claim("email", email)
                .claim("role", "CUSTOMER")
                .issuedAt(Instant.now())
                .expiresAt(Instant.now().plusSeconds(300))
                .build();
    }

    @Test
    void returnsExistingProfileWithoutCreatingNewRow() {
        UUID userId = UUID.randomUUID();
        UserProfile existing = new UserProfile(userId, "Ananya", "ananya@example.com");
        when(userProfileRepository.findById(userId)).thenReturn(Optional.of(existing));

        UserProfileResponse response = userProfileService.getOrCreateProfile(
                buildJwt(userId, "Ananya", "ananya@example.com"));

        assertThat(response.id()).isEqualTo(userId);
        assertThat(response.name()).isEqualTo("Ananya");
        assertThat(response.email()).isEqualTo("ananya@example.com");
        verify(lazyProfileCreator, never()).tryCreate(any(), any(), any());
    }

    @Test
    void createsProfileLazilyWhenMissing() {
        UUID userId = UUID.randomUUID();
        UserProfile created = new UserProfile(userId, "Vikram", "vikram@example.com");
        when(userProfileRepository.findById(userId)).thenReturn(Optional.empty());
        when(lazyProfileCreator.tryCreate(userId, "Vikram", "vikram@example.com"))
                .thenReturn(Optional.of(created));

        UserProfileResponse response = userProfileService.getOrCreateProfile(
                buildJwt(userId, "  Vikram ", " VIKRAM@example.com "));

        assertThat(response.id()).isEqualTo(userId);
        assertThat(response.name()).isEqualTo("Vikram");
        assertThat(response.email()).isEqualTo("vikram@example.com");
    }

    @Test
    void recoversFromConcurrentInsertRaceByReReading() {
        UUID userId = UUID.randomUUID();
        UserProfile winnerRow = new UserProfile(userId, "Meera", "meera@example.com");
        when(userProfileRepository.findById(userId))
                .thenReturn(Optional.empty())
                .thenReturn(Optional.of(winnerRow));
        when(lazyProfileCreator.tryCreate(userId, "Meera", "meera@example.com"))
                .thenReturn(Optional.empty());

        UserProfileResponse response = userProfileService.getOrCreateProfile(
                buildJwt(userId, "Meera", "meera@example.com"));

        assertThat(response.id()).isEqualTo(userId);
        assertThat(response.name()).isEqualTo("Meera");
    }

    @Test
    void updatesValidatedFieldsOnExistingProfile() {
        UUID userId = UUID.randomUUID();
        UserProfile existing = new UserProfile(userId, "Old Name", "user@example.com");
        when(userProfileRepository.findById(userId)).thenReturn(Optional.of(existing));
        when(userProfileRepository.saveAndFlush(any(UserProfile.class)))
                .thenAnswer(inv -> inv.getArgument(0));

        UserProfileResponse updated = userProfileService.updateProfile(
                buildJwt(userId, "Old Name", "user@example.com"),
                new UpdateProfileRequest("New Name", "9876543210", "https://cdn.example.com/p.jpg"));

        assertThat(updated.name()).isEqualTo("New Name");
        assertThat(updated.phone()).isEqualTo("9876543210");
        assertThat(updated.photoUrl()).isEqualTo("https://cdn.example.com/p.jpg");
    }

    @Test
    void internalUserLookupReturnsProfileOrThrowsNotFound() {
        UUID userId = UUID.randomUUID();
        UserProfile existing = new UserProfile(userId, "Divya", "divya@example.com");
        existing.setPhone("9876500001");
        when(userProfileRepository.findById(userId)).thenReturn(Optional.of(existing));

        UserProfileResponse found = userProfileService.getInternalUser(userId);
        assertThat(found.name()).isEqualTo("Divya");
        assertThat(found.phone()).isEqualTo("9876500001");

        UUID missing = UUID.randomUUID();
        when(userProfileRepository.findById(missing)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> userProfileService.getInternalUser(missing))
                .isInstanceOf(ResourceNotFoundException.class);
    }
}
