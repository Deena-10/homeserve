package com.homeserve.booking.controller;

import com.homeserve.booking.dto.ProviderEarningsResponse;
import com.homeserve.booking.service.ProviderEarningsService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;

@RestController
@RequestMapping("/api/provider/earnings")
@PreAuthorize("hasRole('PROVIDER')")
@RequiredArgsConstructor
public class ProviderEarningsController {

    private final ProviderEarningsService providerEarningsService;

    @GetMapping
    public ProviderEarningsResponse getEarnings(
            @AuthenticationPrincipal Jwt jwt,
            @RequestParam(required = false) Instant from,
            @RequestParam(required = false) Instant to,
            @RequestParam(defaultValue = "day") String groupBy) {
        return providerEarningsService.getEarnings(jwt, from, to, groupBy);
    }
}
