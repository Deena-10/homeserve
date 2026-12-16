package com.homeserve.booking.service;

import com.homeserve.booking.client.UserServiceClient;
import com.homeserve.booking.dto.BookingDetailResponse;
import com.homeserve.booking.dto.BookingImageDto;
import com.homeserve.booking.dto.BookingStatusHistoryDto;
import com.homeserve.booking.dto.PageResponse;
import com.homeserve.booking.dto.ProviderBookingRequestDto;
import com.homeserve.booking.dto.RecentCustomerDto;
import com.homeserve.booking.dto.UpdateBookingStatusRequest;
import com.homeserve.booking.entity.Booking;
import com.homeserve.booking.entity.BookingProviderRejection;
import com.homeserve.booking.entity.BookingStatus;
import com.homeserve.booking.entity.BookingStatusHistory;
import com.homeserve.booking.exception.ApiException;
import com.homeserve.booking.exception.ResourceNotFoundException;
import com.homeserve.booking.repository.BookingImageRepository;
import com.homeserve.booking.repository.BookingProviderRejectionRepository;
import com.homeserve.booking.repository.BookingRepository;
import com.homeserve.booking.repository.BookingStatusHistoryRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;

@Service
public class ProviderBookingService {

    private static final UUID SYSTEM_ACTOR_ID = UUID.fromString("00000000-0000-0000-0000-000000000000");

    private final BookingRepository bookingRepository;
    private final BookingImageRepository bookingImageRepository;
    private final BookingStatusHistoryRepository historyRepository;
    private final BookingProviderRejectionRepository rejectionRepository;
    private final UserServiceClient userServiceClient;
    private final BookingStateMachine stateMachine;
    private final BookingOtpService otpService;
    private final BookingOtpAttemptService otpAttemptService;
    private final InvoiceService invoiceService;
    private final int otpMaxAttempts;
    private final int requestExpiryMinutes;

    public ProviderBookingService(
            BookingRepository bookingRepository,
            BookingImageRepository bookingImageRepository,
            BookingStatusHistoryRepository historyRepository,
            BookingProviderRejectionRepository rejectionRepository,
            UserServiceClient userServiceClient,
            BookingStateMachine stateMachine,
            BookingOtpService otpService,
            BookingOtpAttemptService otpAttemptService,
            InvoiceService invoiceService,
            @Value("${app.booking.otp-max-attempts:5}") int otpMaxAttempts,
            @Value("${app.booking.request-expiry-minutes:60}") int requestExpiryMinutes) {
        this.bookingRepository = bookingRepository;
        this.bookingImageRepository = bookingImageRepository;
        this.historyRepository = historyRepository;
        this.rejectionRepository = rejectionRepository;
        this.userServiceClient = userServiceClient;
        this.stateMachine = stateMachine;
        this.otpService = otpService;
        this.otpAttemptService = otpAttemptService;
        this.invoiceService = invoiceService;
        this.otpMaxAttempts = otpMaxAttempts;
        this.requestExpiryMinutes = requestExpiryMinutes;
    }

    @Transactional(readOnly = true)
    public PageResponse<ProviderBookingRequestDto> listOpenRequests(Jwt jwt, int page, int size) {
        UserServiceClient.InternalProviderSummary provider = requireEligibleProvider(jwt);
        Pageable pageable = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 50));
        if (provider.offeredServiceIds() == null || provider.offeredServiceIds().isEmpty()) {
            return new PageResponse<>(List.of(), pageable.getPageNumber(), pageable.getPageSize(), 0, 0);
        }
        Page<Booking> matches = bookingRepository.findMatchingOpenRequests(
                provider.offeredServiceIds(),
                provider.city(),
                provider.id(),
                pageable);
        return PageResponse.from(matches, ProviderBookingRequestDto::from);
    }

    @Transactional
    public BookingDetailResponse acceptBooking(Jwt jwt, UUID bookingId) {
        UserServiceClient.InternalProviderSummary provider = requireEligibleProvider(jwt);
        Booking existing = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new ResourceNotFoundException("Booking not found"));

        if (!matchesProviderCapability(existing, provider)) {
            throw new ApiException(
                    HttpStatus.UNPROCESSABLE_ENTITY,
                    "PROVIDER_MISMATCH",
                    "You do not offer this service in the booking city");
        }
        if (existing.getStatus() != BookingStatus.REQUESTED || existing.getProviderId() != null) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "BOOKING_ALREADY_TAKEN",
                    "This booking is no longer available");
        }
        boolean overlaps = bookingRepository.existsOverlappingActiveBooking(
                provider.id(),
                existing.getScheduledStart(),
                existing.getScheduledEnd());
        if (overlaps) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "PROVIDER_SCHEDULE_CONFLICT",
                    "You already have an overlapping active job in this time slot");
        }

        Instant now = Instant.now();
        int updated = bookingRepository.acceptBookingAtomically(
                bookingId,
                provider.id(),
                provider.userId(),
                provider.displayName(),
                now);
        if (updated == 0) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "BOOKING_ALREADY_TAKEN",
                    "Another provider just accepted this booking");
        }

        historyRepository.save(new BookingStatusHistory(
                bookingId,
                BookingStatus.REQUESTED,
                BookingStatus.ACCEPTED,
                provider.userId(),
                "Accepted by " + provider.displayName()));

        Booking accepted = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new ResourceNotFoundException("Booking not found"));
        return buildProviderDetail(accepted);
    }

    @Transactional
    public void rejectBooking(Jwt jwt, UUID bookingId) {
        UserServiceClient.InternalProviderSummary provider = requireEligibleProvider(jwt);
        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new ResourceNotFoundException("Booking not found"));

        if (booking.getStatus() != BookingStatus.REQUESTED) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "INVALID_STATUS_TRANSITION",
                    "Only pending REQUESTED bookings can be rejected");
        }
        if (!matchesProviderCapability(booking, provider)) {
            throw new ApiException(
                    HttpStatus.UNPROCESSABLE_ENTITY,
                    "PROVIDER_MISMATCH",
                    "Booking does not match provider service or city");
        }
        if (!rejectionRepository.existsByBookingIdAndProviderId(bookingId, provider.id())) {
            rejectionRepository.save(new BookingProviderRejection(bookingId, provider.id()));
        }
    }

    @Transactional
    public BookingDetailResponse updateStatus(Jwt jwt, UUID bookingId, UpdateBookingStatusRequest request) {
        UUID providerUserId = BookingService.parseUserId(jwt);
        Booking booking = bookingRepository.findByIdAndProviderUserId(bookingId, providerUserId)
                .orElseThrow(() -> new ResourceNotFoundException("Booking not found"));

        BookingStatus previousStatus = booking.getStatus();
        BookingStatus targetStatus = request.status();
        if (targetStatus != BookingStatus.PROVIDER_ON_THE_WAY
                && targetStatus != BookingStatus.IN_PROGRESS
                && targetStatus != BookingStatus.COMPLETED) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "UNSUPPORTED_STATUS_UPDATE",
                    "Provider status update supports PROVIDER_ON_THE_WAY, IN_PROGRESS, or COMPLETED");
        }

        stateMachine.validateTransition(previousStatus, targetStatus);

        if (targetStatus == BookingStatus.COMPLETED) {
            verifyCompletionOtp(booking, request.otp());
            BigDecimal finalPrice = request.finalPrice() != null
                    ? request.finalPrice()
                    : booking.getEstimatedPrice();
            booking.setFinalPrice(finalPrice);
        }

        booking.setStatus(targetStatus);
        booking.setUpdatedAt(Instant.now());
        Booking saved = bookingRepository.save(booking);

        String note = request.note() != null && !request.note().isBlank()
                ? request.note().trim()
                : defaultTransitionNote(targetStatus);
        historyRepository.save(new BookingStatusHistory(
                saved.getId(),
                previousStatus,
                targetStatus,
                providerUserId,
                note));

        if (targetStatus == BookingStatus.COMPLETED) {
            invoiceService.createForCompletedBooking(saved);
        }

        return buildProviderDetail(saved);
    }

    @Transactional(readOnly = true)
    public PageResponse<RecentCustomerDto> getRecentCustomers(Jwt jwt, int page, int size) {
        UUID providerUserId = BookingService.parseUserId(jwt);
        Pageable pageable = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 50));
        Page<RecentCustomerDto> customers = bookingRepository.findRecentCustomers(providerUserId, pageable);
        return new PageResponse<>(
                customers.getContent(),
                customers.getNumber(),
                customers.getSize(),
                customers.getTotalElements(),
                customers.getTotalPages());
    }

    @Transactional
    public int expireStaleRequests() {
        Instant cutoff = Instant.now().minus(requestExpiryMinutes, ChronoUnit.MINUTES);
        List<Booking> stale = bookingRepository.findStaleRequestedBookings(cutoff);
        int count = 0;
        for (Booking booking : stale) {
            if (!stateMachine.canTransition(booking.getStatus(), BookingStatus.EXPIRED)) {
                continue;
            }
            booking.setStatus(BookingStatus.EXPIRED);
            booking.setUpdatedAt(Instant.now());
            bookingRepository.save(booking);
            historyRepository.save(new BookingStatusHistory(
                    booking.getId(),
                    BookingStatus.REQUESTED,
                    BookingStatus.EXPIRED,
                    SYSTEM_ACTOR_ID,
                    "Request expired after timeout"));
            count++;
        }
        return count;
    }

    private UserServiceClient.InternalProviderSummary requireEligibleProvider(Jwt jwt) {
        UUID userId = BookingService.parseUserId(jwt);
        UserServiceClient.InternalProviderSummary provider = userServiceClient.getProviderSummary(userId);
        if (!"APPROVED".equals(provider.verificationStatus())) {
            throw new ApiException(
                    HttpStatus.UNPROCESSABLE_ENTITY,
                    "PROVIDER_NOT_APPROVED",
                    "Only approved providers can access booking requests");
        }
        if (!provider.online()) {
            throw new ApiException(
                    HttpStatus.UNPROCESSABLE_ENTITY,
                    "PROVIDER_OFFLINE",
                    "Go online in onboarding settings to view and accept requests");
        }
        return provider;
    }

    private boolean matchesProviderCapability(Booking booking, UserServiceClient.InternalProviderSummary provider) {
        if (provider.offeredServiceIds() == null || !provider.offeredServiceIds().contains(booking.getServiceId())) {
            return false;
        }
        return booking.getCity() != null
                && provider.city() != null
                && booking.getCity().equalsIgnoreCase(provider.city().trim());
    }

    private void verifyCompletionOtp(Booking booking, String rawOtp) {
        if (booking.getOtpFailedAttempts() >= otpMaxAttempts) {
            throw new ApiException(
                    HttpStatus.TOO_MANY_REQUESTS,
                    "OTP_ATTEMPTS_EXCEEDED",
                    "Too many incorrect OTP attempts");
        }
        if (rawOtp == null || rawOtp.isBlank()) {
            throw new ApiException(
                    HttpStatus.UNPROCESSABLE_ENTITY,
                    "OTP_REQUIRED",
                    "Completion OTP from the customer is required");
        }
        if (!otpService.matches(rawOtp, booking.getCompletionOtpHash())) {
            int attempts = otpAttemptService.incrementFailedAttempts(booking.getId());
            int remaining = Math.max(otpMaxAttempts - attempts, 0);
            throw new ApiException(
                    HttpStatus.UNPROCESSABLE_ENTITY,
                    "INVALID_OTP",
                    remaining > 0
                            ? "Incorrect completion OTP. " + remaining + " attempts remaining."
                            : "Incorrect completion OTP. Maximum attempts reached.");
        }
    }

    private String defaultTransitionNote(BookingStatus status) {
        return switch (status) {
            case PROVIDER_ON_THE_WAY -> "Provider is on the way";
            case IN_PROGRESS -> "Work started";
            case COMPLETED -> "Job completed with OTP verification";
            default -> "Status updated";
        };
    }

    private BookingDetailResponse buildProviderDetail(Booking booking) {
        List<BookingImageDto> images = bookingImageRepository.findByBookingIdOrderByCreatedAtAsc(booking.getId()).stream()
                .map(BookingImageDto::from)
                .toList();
        List<BookingStatusHistoryDto> history = historyRepository.findByBookingIdOrderByChangedAtAsc(booking.getId()).stream()
                .map(BookingStatusHistoryDto::from)
                .toList();
        return BookingDetailResponse.from(booking, null, images, history);
    }
}
