package com.homeserve.booking.controller;

import com.homeserve.booking.dto.BookingDetailResponse;
import com.homeserve.booking.dto.PageResponse;
import com.homeserve.booking.dto.ProviderBookingRequestDto;
import com.homeserve.booking.dto.RecentCustomerDto;
import com.homeserve.booking.dto.UpdateBookingStatusRequest;
import com.homeserve.booking.service.ProviderBookingService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/provider/bookings")
@RequiredArgsConstructor
@PreAuthorize("hasRole('PROVIDER')")
public class ProviderBookingController {

    private final ProviderBookingService providerBookingService;

    @GetMapping("/requests")
    public PageResponse<ProviderBookingRequestDto> listOpenRequests(
            @AuthenticationPrincipal Jwt jwt,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return providerBookingService.listOpenRequests(jwt, page, size);
    }

    @PostMapping("/{id}/accept")
    public BookingDetailResponse acceptBooking(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID id) {
        return providerBookingService.acceptBooking(jwt, id);
    }

    @PostMapping("/{id}/reject")
    public ResponseEntity<Void> rejectBooking(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID id) {
        providerBookingService.rejectBooking(jwt, id);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{id}/status")
    public BookingDetailResponse updateStatus(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID id,
            @Valid @RequestBody UpdateBookingStatusRequest request) {
        return providerBookingService.updateStatus(jwt, id, request);
    }

    @GetMapping("/recent-customers")
    public PageResponse<RecentCustomerDto> getRecentCustomers(
            @AuthenticationPrincipal Jwt jwt,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return providerBookingService.getRecentCustomers(jwt, page, size);
    }
}
