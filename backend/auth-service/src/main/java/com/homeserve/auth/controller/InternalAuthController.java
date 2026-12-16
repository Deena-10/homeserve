package com.homeserve.auth.controller;

import com.homeserve.auth.dto.InternalUserResponse;
import com.homeserve.auth.entity.AuthUser;
import com.homeserve.auth.exception.ApiException;
import com.homeserve.auth.repository.AuthUserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/internal/users")
@RequiredArgsConstructor
public class InternalAuthController {

    private final AuthUserRepository authUserRepository;

    @GetMapping("/{id}")
    public InternalUserResponse getUserById(@PathVariable UUID id) {
        AuthUser user = authUserRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "User not found"));
        return new InternalUserResponse(user.getId(), user.getName(), user.getEmail(), user.getPhone());
    }
}
