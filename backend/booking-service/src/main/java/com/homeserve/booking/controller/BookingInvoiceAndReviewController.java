package com.homeserve.booking.controller;

import com.homeserve.booking.dto.CreateReviewRequest;
import com.homeserve.booking.dto.InvoiceResponse;
import com.homeserve.booking.dto.ReviewDto;
import com.homeserve.booking.service.InvoiceService;
import com.homeserve.booking.service.ReviewService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/bookings/{id}")
@RequiredArgsConstructor
public class BookingInvoiceAndReviewController {

    private final InvoiceService invoiceService;
    private final ReviewService reviewService;

    @GetMapping("/invoice")
    @PreAuthorize("hasAnyRole('CUSTOMER','PROVIDER')")
    public InvoiceResponse getInvoice(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID id) {
        return invoiceService.getInvoiceForParticipant(jwt, id);
    }

    @PostMapping("/review")
    @PreAuthorize("hasRole('CUSTOMER')")
    public ResponseEntity<ReviewDto> createReview(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID id,
            @Valid @RequestBody CreateReviewRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(reviewService.createReview(jwt, id, request));
    }

    @GetMapping("/review")
    @PreAuthorize("hasAnyRole('CUSTOMER','PROVIDER')")
    public ReviewDto getReview(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID id) {
        return reviewService.getReviewForParticipant(jwt, id);
    }
}
