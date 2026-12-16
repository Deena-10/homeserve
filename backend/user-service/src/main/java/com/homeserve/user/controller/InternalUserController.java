package com.homeserve.user.controller;

import com.homeserve.user.dto.UserProfileResponse;
import com.homeserve.user.service.UserProfileService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/internal/users")
@RequiredArgsConstructor
public class InternalUserController {

    private final UserProfileService userProfileService;

    @GetMapping("/{id}")
    public UserProfileResponse getUser(@PathVariable UUID id) {
        return userProfileService.getInternalUser(id);
    }
}
