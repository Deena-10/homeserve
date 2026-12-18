package com.homeserve.booking.controller;

import com.homeserve.booking.dto.AdminBookingStatsResponse;
import com.homeserve.booking.service.AdminBookingService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;

@RestController
@RequestMapping("/api/admin/stats")
@PreAuthorize("hasRole('ADMIN')")
@RequiredArgsConstructor
public class AdminStatsController {

    private final AdminBookingService adminBookingService;

    @GetMapping("/bookings")
    public AdminBookingStatsResponse getBookingStats(
            @RequestParam(required = false) Instant from,
            @RequestParam(required = false) Instant to) {
        return adminBookingService.getBookingStats(from, to);
    }
}
