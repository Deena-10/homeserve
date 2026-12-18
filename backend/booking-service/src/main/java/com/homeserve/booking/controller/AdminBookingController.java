package com.homeserve.booking.controller;

import com.homeserve.booking.dto.AdminBookingDetailResponse;
import com.homeserve.booking.dto.AssignProviderRequest;
import com.homeserve.booking.dto.BookingSummaryResponse;
import com.homeserve.booking.dto.CancelBookingRequest;
import com.homeserve.booking.dto.PageResponse;
import com.homeserve.booking.entity.BookingStatus;
import com.homeserve.booking.service.AdminBookingService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.UUID;

@RestController
@RequestMapping("/api/admin/bookings")
@PreAuthorize("hasRole('ADMIN')")
@RequiredArgsConstructor
public class AdminBookingController {

    private final AdminBookingService adminBookingService;

    @GetMapping
    public PageResponse<BookingSummaryResponse> listBookings(
            @RequestParam(required = false) BookingStatus status,
            @RequestParam(required = false) Instant from,
            @RequestParam(required = false) Instant to,
            @RequestParam(required = false) String city,
            @RequestParam(required = false) UUID serviceId,
            @RequestParam(required = false) UUID providerId,
            @RequestParam(required = false) UUID customerId,
            @RequestParam(required = false) String q,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return adminBookingService.listBookings(
                status, from, to, city, serviceId, providerId, customerId, q, page, size);
    }

    @GetMapping("/{id}")
    public AdminBookingDetailResponse getBookingDetail(@PathVariable UUID id) {
        return adminBookingService.getBookingDetail(id);
    }

    @PatchMapping("/{id}/assign")
    public AdminBookingDetailResponse assignProvider(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID id,
            @Valid @RequestBody AssignProviderRequest request) {
        return adminBookingService.assignProvider(jwt, id, request);
    }

    @PostMapping("/{id}/cancel")
    public AdminBookingDetailResponse cancelBooking(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID id,
            @Valid @RequestBody CancelBookingRequest request) {
        return adminBookingService.cancelBooking(jwt, id, request);
    }
}
