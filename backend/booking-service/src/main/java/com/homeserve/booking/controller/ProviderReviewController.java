package com.homeserve.booking.controller;

import com.homeserve.booking.dto.PageResponse;
import com.homeserve.booking.dto.ReviewDto;
import com.homeserve.booking.service.ReviewService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/provider/reviews")
@RequiredArgsConstructor
@PreAuthorize("hasRole('PROVIDER')")
public class ProviderReviewController {

    private final ReviewService reviewService;

    @GetMapping
    public PageResponse<ReviewDto> getMyReviews(
            @AuthenticationPrincipal Jwt jwt,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return reviewService.getMyProviderReviews(jwt, page, size);
    }
}
