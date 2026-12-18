package com.homeserve.auth.controller;

import com.homeserve.auth.dto.AdminAuthStatsResponse;
import com.homeserve.auth.service.AdminAuthService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/admin/auth")
@PreAuthorize("hasRole('ADMIN')")
@RequiredArgsConstructor
public class AdminAuthStatsController {

    private final AdminAuthService adminAuthService;

    @GetMapping("/stats")
    public ResponseEntity<AdminAuthStatsResponse> getStats() {
        return ResponseEntity.ok(adminAuthService.getStats());
    }
}
