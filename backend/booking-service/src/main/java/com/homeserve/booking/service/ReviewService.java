package com.homeserve.booking.service;

import com.homeserve.booking.client.UserServiceClient;
import com.homeserve.booking.dto.CreateReviewRequest;
import com.homeserve.booking.dto.PageResponse;
import com.homeserve.booking.dto.ReviewDto;
import com.homeserve.booking.entity.Booking;
import com.homeserve.booking.entity.BookingStatus;
import com.homeserve.booking.entity.Review;
import com.homeserve.booking.exception.ApiException;
import com.homeserve.booking.exception.ResourceNotFoundException;
import com.homeserve.booking.repository.BookingRepository;
import com.homeserve.booking.repository.ReviewRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

@Service
@RequiredArgsConstructor
public class ReviewService {

    private final ReviewRepository reviewRepository;
    private final BookingRepository bookingRepository;
    private final UserServiceClient userServiceClient;

    @Transactional
    public ReviewDto createReview(Jwt jwt, UUID bookingId, CreateReviewRequest request) {
        UUID customerId = BookingService.parseUserId(jwt);
        Booking booking = bookingRepository.findByIdAndCustomerId(bookingId, customerId)
                .orElseThrow(() -> new ResourceNotFoundException("Booking not found"));

        if (booking.getStatus() != BookingStatus.COMPLETED) {
            throw new ApiException(
                    HttpStatus.UNPROCESSABLE_ENTITY,
                    "BOOKING_NOT_COMPLETED",
                    "Only completed bookings can be reviewed");
        }
        if (booking.getProviderId() == null || booking.getProviderUserId() == null) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "PROVIDER_MISSING",
                    "Cannot review a booking without an assigned provider");
        }
        if (reviewRepository.existsByBookingId(bookingId)) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "REVIEW_ALREADY_EXISTS",
                    "This booking has already been reviewed");
        }

        String comment = request.comment() != null && !request.comment().isBlank()
                ? request.comment().trim()
                : null;
        Review saved = reviewRepository.saveAndFlush(new Review(
                booking.getId(),
                booking.getCustomerId(),
                booking.getCustomerName(),
                booking.getProviderId(),
                booking.getProviderUserId(),
                booking.getServiceName(),
                (short) request.rating(),
                comment));

        userServiceClient.updateProviderRating(booking.getProviderId(), request.rating());
        return ReviewDto.from(saved);
    }

    @Transactional(readOnly = true)
    public ReviewDto getReviewForParticipant(Jwt jwt, UUID bookingId) {
        UUID callerId = BookingService.parseUserId(jwt);
        String role = BookingService.parseRole(jwt);
        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new ResourceNotFoundException("Booking not found"));

        boolean isParticipant = ("CUSTOMER".equals(role) && booking.getCustomerId().equals(callerId))
                || ("PROVIDER".equals(role) && callerId.equals(booking.getProviderUserId()));
        if (!isParticipant) {
            throw new ResourceNotFoundException("Review not found");
        }

        Review review = reviewRepository.findByBookingId(bookingId)
                .orElseThrow(() -> new ResourceNotFoundException("Review not found"));
        return ReviewDto.from(review);
    }

    @Transactional(readOnly = true)
    public PageResponse<ReviewDto> getMyProviderReviews(Jwt jwt, int page, int size) {
        UUID providerUserId = BookingService.parseUserId(jwt);
        Pageable pageable = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 50));
        Page<Review> reviews = reviewRepository.findByProviderUserIdOrderByCreatedAtDesc(providerUserId, pageable);
        return PageResponse.from(reviews, ReviewDto::from);
    }
}
