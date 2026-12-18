package com.homeserve.booking.service;

import com.homeserve.booking.client.AuthServiceClient;
import com.homeserve.booking.client.CatalogClient;
import com.homeserve.booking.client.UserServiceClient;
import com.homeserve.booking.dto.BookingDetailResponse;
import com.homeserve.booking.dto.BookingImageDto;
import com.homeserve.booking.dto.BookingStatusHistoryDto;
import com.homeserve.booking.dto.BookingSummaryResponse;
import com.homeserve.booking.dto.CancelBookingRequest;
import com.homeserve.booking.dto.CreateBookingRequest;
import com.homeserve.booking.dto.PageResponse;
import com.homeserve.booking.entity.AddressSnapshot;
import com.homeserve.booking.entity.Booking;
import com.homeserve.booking.entity.BookingImage;
import com.homeserve.booking.entity.BookingStatus;
import com.homeserve.booking.entity.BookingStatusHistory;
import com.homeserve.booking.exception.ApiException;
import com.homeserve.booking.exception.ResourceNotFoundException;
import com.homeserve.booking.repository.BookingImageRepository;
import com.homeserve.booking.repository.BookingRepository;
import com.homeserve.booking.repository.BookingStatusHistoryRepository;
import com.homeserve.booking.storage.DocumentStorage;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;

@Service
public class BookingService {

    private static final int MAX_BOOKING_DAYS_AHEAD = 60;
    private static final int DEFAULT_DURATION_MINUTES = 60;

    private final BookingRepository bookingRepository;
    private final BookingImageRepository bookingImageRepository;
    private final BookingStatusHistoryRepository historyRepository;
    private final CatalogClient catalogClient;
    private final UserServiceClient userServiceClient;
    private final AuthServiceClient authServiceClient;
    private final BookingStateMachine stateMachine;
    private final BookingOtpService otpService;
    private final DocumentStorage documentStorage;
    private final int maxImages;
    private final long maxFileBytes;

    public BookingService(
            BookingRepository bookingRepository,
            BookingImageRepository bookingImageRepository,
            BookingStatusHistoryRepository historyRepository,
            CatalogClient catalogClient,
            UserServiceClient userServiceClient,
            AuthServiceClient authServiceClient,
            BookingStateMachine stateMachine,
            BookingOtpService otpService,
            DocumentStorage documentStorage,
            @Value("${app.booking.max-images:5}") int maxImages,
            @Value("${app.booking.max-file-bytes:5242880}") long maxFileBytes) {
        this.bookingRepository = bookingRepository;
        this.bookingImageRepository = bookingImageRepository;
        this.historyRepository = historyRepository;
        this.catalogClient = catalogClient;
        this.userServiceClient = userServiceClient;
        this.authServiceClient = authServiceClient;
        this.stateMachine = stateMachine;
        this.otpService = otpService;
        this.documentStorage = documentStorage;
        this.maxImages = maxImages;
        this.maxFileBytes = maxFileBytes;
    }

    @Transactional
    public BookingDetailResponse createBooking(Jwt jwt, CreateBookingRequest request) {
        UUID customerId = parseUserId(jwt);
        Instant now = Instant.now();
        validateScheduledStart(request.scheduledStart(), now);

        CatalogClient.CatalogServiceSnapshot service = catalogClient.getActiveService(request.serviceId());
        AddressSnapshot address = userServiceClient.getOwnedAddress(request.addressId(), customerId);

        CustomerIdentity identity = resolveCustomerIdentity(customerId, jwt);
        int durationMinutes = service.durationMinutes() != null && service.durationMinutes() > 0
                ? service.durationMinutes()
                : DEFAULT_DURATION_MINUTES;
        Instant scheduledEnd = request.scheduledStart().plus(durationMinutes, ChronoUnit.MINUTES);

        UUID bookingId = UUID.randomUUID();
        Instant createdAt = now.truncatedTo(ChronoUnit.MILLIS);
        String plainOtp = otpService.generateOtp(bookingId, customerId, createdAt);
        String otpHash = otpService.hashOtp(plainOtp);

        Booking booking = new Booking(
                bookingId,
                customerId,
                identity.name(),
                identity.phone(),
                service.id(),
                service.name(),
                service.categoryName(),
                service.pricingType(),
                service.basePrice(),
                request.scheduledStart(),
                scheduledEnd,
                address,
                request.description().trim(),
                otpHash,
                createdAt);

        Booking saved = bookingRepository.save(booking);
        BookingStatusHistory initialHistory = historyRepository.save(new BookingStatusHistory(
                saved.getId(),
                null,
                BookingStatus.REQUESTED,
                customerId,
                "Booking created"));

        return BookingDetailResponse.from(
                saved,
                plainOtp,
                List.of(),
                List.of(BookingStatusHistoryDto.from(initialHistory)));
    }

    @Transactional(readOnly = true)
    public PageResponse<BookingSummaryResponse> getMyBookings(
            Jwt jwt,
            List<BookingStatus> statuses,
            int page,
            int size) {
        UUID userId = parseUserId(jwt);
        String role = parseRole(jwt);
        Pageable pageable = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 50));

        Page<Booking> result;
        boolean filterByStatus = statuses != null && !statuses.isEmpty();
        if ("PROVIDER".equals(role)) {
            result = filterByStatus
                    ? bookingRepository.findByProviderUserIdAndStatusInOrderByCreatedAtDesc(userId, statuses, pageable)
                    : bookingRepository.findByProviderUserIdOrderByCreatedAtDesc(userId, pageable);
        } else {
            result = filterByStatus
                    ? bookingRepository.findByCustomerIdAndStatusInOrderByCreatedAtDesc(userId, statuses, pageable)
                    : bookingRepository.findByCustomerIdOrderByCreatedAtDesc(userId, pageable);
        }

        return PageResponse.from(result, BookingSummaryResponse::from);
    }

    @Transactional(readOnly = true)
    public BookingDetailResponse getBookingDetail(Jwt jwt, UUID bookingId) {
        UUID callerId = parseUserId(jwt);
        String role = parseRole(jwt);
        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new ResourceNotFoundException("Booking not found"));
        ensureCanRead(booking, callerId, role);

        List<BookingImageDto> images = bookingImageRepository.findByBookingIdOrderByCreatedAtAsc(bookingId).stream()
                .map(BookingImageDto::from)
                .toList();
        List<BookingStatusHistoryDto> history = historyRepository.findByBookingIdOrderByChangedAtAsc(bookingId).stream()
                .map(BookingStatusHistoryDto::from)
                .toList();
        String visibleOtp = "CUSTOMER".equals(role) ? otpService.visibleOtpForCustomer(booking, callerId) : null;
        return BookingDetailResponse.from(booking, visibleOtp, images, history);
    }

    @Transactional
    public BookingDetailResponse cancelBooking(Jwt jwt, UUID bookingId, CancelBookingRequest request) {
        UUID callerId = parseUserId(jwt);
        String role = parseRole(jwt);
        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new ResourceNotFoundException("Booking not found"));

        if ("CUSTOMER".equals(role)) {
            if (!booking.getCustomerId().equals(callerId)) {
                throw new ResourceNotFoundException("Booking not found");
            }
        } else if ("PROVIDER".equals(role)) {
            if (!callerId.equals(booking.getProviderUserId())) {
                throw new ResourceNotFoundException("Booking not found");
            }
        } else {
            throw new ResourceNotFoundException("Booking not found");
        }

        BookingStatus previousStatus = booking.getStatus();
        stateMachine.validateTransition(previousStatus, BookingStatus.CANCELLED);

        String trimmedReason = request.reason().trim();
        booking.setStatus(BookingStatus.CANCELLED);
        booking.setCancelReason(trimmedReason);
        booking.setUpdatedAt(Instant.now());
        Booking saved = bookingRepository.save(booking);

        historyRepository.save(new BookingStatusHistory(
                saved.getId(),
                previousStatus,
                BookingStatus.CANCELLED,
                callerId,
                trimmedReason));

        return getBookingDetail(jwt, saved.getId());
    }

    @Transactional
    public BookingImageDto uploadProblemPhoto(Jwt jwt, UUID bookingId, MultipartFile file) {
        UUID customerId = parseUserId(jwt);
        Booking booking = bookingRepository.findByIdAndCustomerId(bookingId, customerId)
                .orElseThrow(() -> new ResourceNotFoundException("Booking not found"));

        if (booking.getStatus().isTerminal()) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "BOOKING_TERMINAL",
                    "Cannot upload photos once booking is completed, cancelled, or expired");
        }

        if (bookingImageRepository.countByBookingId(bookingId) >= maxImages) {
            throw new ApiException(
                    HttpStatus.UNPROCESSABLE_ENTITY,
                    "MAX_BOOKING_IMAGES",
                    "At most " + maxImages + " photos can be uploaded per booking");
        }

        byte[] bytes;
        try {
            bytes = file.getBytes();
        } catch (IOException ex) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_FILE", "Could not read uploaded file");
        }

        DocumentFileValidator.ValidatedFile validated = DocumentFileValidator.validate(
                bytes,
                file.getOriginalFilename(),
                maxFileBytes);
        String storageKey = "bookings/" + bookingId + "/" + UUID.randomUUID() + validated.extension();
        documentStorage.upload(storageKey, bytes, validated.contentType());

        BookingImage saved = bookingImageRepository.save(new BookingImage(
                bookingId,
                storageKey,
                validated.sanitizedOriginalName(),
                validated.contentType(),
                bytes.length,
                customerId));
        return BookingImageDto.from(saved);
    }

    @Transactional(readOnly = true)
    public ImageDownload downloadProblemPhoto(Jwt jwt, UUID bookingId, UUID imageId) {
        UUID callerId = parseUserId(jwt);
        String role = parseRole(jwt);
        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new ResourceNotFoundException("Booking not found"));
        ensureCanRead(booking, callerId, role);

        BookingImage image = bookingImageRepository.findByIdAndBookingId(imageId, bookingId)
                .orElseThrow(() -> new ResourceNotFoundException("Booking image not found"));
        byte[] bytes = documentStorage.load(image.getStorageKey());
        return new ImageDownload(image.getOriginalName(), image.getContentType(), bytes);
    }

    @Transactional
    public void deleteProblemPhoto(Jwt jwt, UUID bookingId, UUID imageId) {
        UUID customerId = parseUserId(jwt);
        Booking booking = bookingRepository.findByIdAndCustomerId(bookingId, customerId)
                .orElseThrow(() -> new ResourceNotFoundException("Booking not found"));

        if (booking.getStatus() != BookingStatus.REQUESTED && booking.getStatus() != BookingStatus.ACCEPTED) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "BOOKING_STATUS_LOCKED",
                    "Photos can only be deleted while booking is REQUESTED or ACCEPTED");
        }

        BookingImage image = bookingImageRepository.findByIdAndBookingId(imageId, bookingId)
                .orElseThrow(() -> new ResourceNotFoundException("Booking image not found"));
        String storageKey = image.getStorageKey();
        bookingImageRepository.delete(image);
        documentStorage.delete(storageKey);
    }

    public record ImageDownload(String filename, String contentType, byte[] bytes) {
    }

    public static UUID parseUserId(Jwt jwt) {
        try {
            return UUID.fromString(jwt.getSubject());
        } catch (IllegalArgumentException | NullPointerException ex) {
            throw new IllegalArgumentException("Invalid JWT subject", ex);
        }
    }

    public static String parseRole(Jwt jwt) {
        String role = jwt.getClaimAsString("role");
        return role == null ? "" : role;
    }

    private void validateScheduledStart(Instant scheduledStart, Instant now) {
        if (!scheduledStart.isAfter(now)) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "INVALID_SCHEDULED_START",
                    "Scheduled start time must be in the future");
        }
        if (scheduledStart.isAfter(now.plus(MAX_BOOKING_DAYS_AHEAD, ChronoUnit.DAYS))) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "INVALID_SCHEDULED_START",
                    "Scheduled start time must be within 60 days from now");
        }
    }

    private CustomerIdentity resolveCustomerIdentity(UUID customerId, Jwt jwt) {
        UserServiceClient.InternalUserSummary userSummary = userServiceClient.getUserSummaryOrNull(customerId);
        String name = userSummary != null ? blankToNull(userSummary.name()) : null;
        String phone = userSummary != null ? blankToNull(userSummary.phone()) : null;

        if (phone == null || name == null) {
            UserServiceClient.InternalUserSummary authSummary = authServiceClient.getUserSummaryOrNull(customerId);
            if (authSummary != null) {
                if (name == null) {
                    name = blankToNull(authSummary.name());
                }
                if (phone == null) {
                    phone = blankToNull(authSummary.phone());
                }
            }
        }

        if (name == null) {
            name = blankToNull(jwt.getClaimAsString("name"));
        }
        if (name == null) {
            name = "Customer";
        }
        if (name.length() > 120) {
            name = name.substring(0, 120);
        }
        return new CustomerIdentity(name, phone);
    }

    private void ensureCanRead(Booking booking, UUID callerId, String role) {
        if ("ADMIN".equals(role)) {
            return;
        }
        if ("CUSTOMER".equals(role) && booking.getCustomerId().equals(callerId)) {
            return;
        }
        if ("PROVIDER".equals(role) && callerId.equals(booking.getProviderUserId())) {
            return;
        }
        throw new ResourceNotFoundException("Booking not found");
    }

    private String blankToNull(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        return value.trim();
    }

    private record CustomerIdentity(String name, String phone) {
    }
}
