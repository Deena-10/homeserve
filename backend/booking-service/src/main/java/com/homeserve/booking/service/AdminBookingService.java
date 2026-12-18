package com.homeserve.booking.service;

import com.homeserve.booking.client.UserServiceClient;
import com.homeserve.booking.dto.AdminBookingDetailResponse;
import com.homeserve.booking.dto.AdminBookingStatsResponse;
import com.homeserve.booking.dto.AssignProviderRequest;
import com.homeserve.booking.dto.BookingImageDto;
import com.homeserve.booking.dto.BookingStatusHistoryDto;
import com.homeserve.booking.dto.BookingSummaryResponse;
import com.homeserve.booking.dto.CancelBookingRequest;
import com.homeserve.booking.dto.InvoiceResponse;
import com.homeserve.booking.dto.PageResponse;
import com.homeserve.booking.dto.ReviewDto;
import com.homeserve.booking.entity.Booking;
import com.homeserve.booking.entity.BookingStatus;
import com.homeserve.booking.entity.BookingStatusHistory;
import com.homeserve.booking.exception.ApiException;
import com.homeserve.booking.exception.ResourceNotFoundException;
import com.homeserve.booking.repository.BookingImageRepository;
import com.homeserve.booking.repository.BookingRepository;
import com.homeserve.booking.repository.BookingStatusHistoryRepository;
import com.homeserve.booking.repository.InvoiceRepository;
import com.homeserve.booking.repository.ReviewRepository;
import jakarta.persistence.criteria.Predicate;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.TreeMap;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class AdminBookingService {

    private static final int MAX_PAGE_SIZE = 100;
    private static final int DEFAULT_STATS_WINDOW_DAYS = 30;

    private final BookingRepository bookingRepository;
    private final BookingImageRepository bookingImageRepository;
    private final BookingStatusHistoryRepository historyRepository;
    private final InvoiceRepository invoiceRepository;
    private final ReviewRepository reviewRepository;
    private final UserServiceClient userServiceClient;
    private final BookingStateMachine stateMachine;

    @Transactional(readOnly = true)
    public PageResponse<BookingSummaryResponse> listBookings(
            BookingStatus status,
            Instant from,
            Instant to,
            String city,
            UUID serviceId,
            UUID providerId,
            UUID customerId,
            String q,
            int page,
            int size) {
        if (from != null && to != null && from.isAfter(to)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_DATE_RANGE", "from must not be after to");
        }
        int safePage = Math.max(page, 0);
        int safeSize = Math.min(Math.max(size, 1), MAX_PAGE_SIZE);
        Pageable pageable = PageRequest.of(safePage, safeSize, Sort.by(Sort.Direction.DESC, "createdAt"));

        Specification<Booking> spec = (root, cq, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (status != null) {
                predicates.add(cb.equal(root.get("status"), status));
            }
            if (from != null) {
                predicates.add(cb.greaterThanOrEqualTo(root.get("createdAt"), from));
            }
            if (to != null) {
                predicates.add(cb.lessThanOrEqualTo(root.get("createdAt"), to));
            }
            if (city != null && !city.isBlank()) {
                String pattern = "%" + city.trim().toLowerCase(Locale.ROOT) + "%";
                predicates.add(cb.like(cb.lower(root.get("city")), pattern));
            }
            if (serviceId != null) {
                predicates.add(cb.equal(root.get("serviceId"), serviceId));
            }
            if (providerId != null) {
                predicates.add(cb.or(
                        cb.equal(root.get("providerId"), providerId),
                        cb.equal(root.get("providerUserId"), providerId)));
            }
            if (customerId != null) {
                predicates.add(cb.equal(root.get("customerId"), customerId));
            }
            if (q != null && !q.isBlank()) {
                String pattern = "%" + q.trim().toLowerCase(Locale.ROOT) + "%";
                jakarta.persistence.criteria.Expression<String> idAsText =
                        cb instanceof org.hibernate.query.criteria.HibernateCriteriaBuilder hcb
                                && root.get("id") instanceof org.hibernate.query.criteria.JpaExpression<?> idExpr
                                ? hcb.cast(idExpr, String.class)
                                : root.get("id").as(String.class);
                predicates.add(cb.or(
                        cb.like(cb.lower(idAsText), pattern),
                        cb.like(cb.lower(root.get("customerName")), pattern)));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };

        Page<Booking> result = bookingRepository.findAll(spec, pageable);
        return PageResponse.from(result, BookingSummaryResponse::from);
    }

    @Transactional(readOnly = true)
    public AdminBookingDetailResponse getBookingDetail(UUID bookingId) {
        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new ResourceNotFoundException("Booking not found"));
        return buildAdminDetail(booking);
    }

    @Transactional
    public AdminBookingDetailResponse assignProvider(Jwt jwt, UUID bookingId, AssignProviderRequest request) {
        UUID adminId = BookingService.parseUserId(jwt);
        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new ResourceNotFoundException("Booking not found"));

        BookingStatus previousStatus = booking.getStatus();
        if (previousStatus != BookingStatus.REQUESTED && previousStatus != BookingStatus.ACCEPTED) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "INVALID_STATUS_TRANSITION",
                    "Only REQUESTED or ACCEPTED bookings can be assigned or reassigned");
        }

        UserServiceClient.InternalProviderSummary provider = userServiceClient.getProviderSummary(request.providerId());
        if (!"APPROVED".equals(provider.verificationStatus())) {
            throw new ApiException(
                    HttpStatus.UNPROCESSABLE_ENTITY,
                    "PROVIDER_NOT_APPROVED",
                    "Only APPROVED providers can be assigned to a booking");
        }
        if (provider.offeredServiceIds() == null || !provider.offeredServiceIds().contains(booking.getServiceId())) {
            throw new ApiException(
                    HttpStatus.UNPROCESSABLE_ENTITY,
                    "PROVIDER_SERVICE_MISMATCH",
                    "Provider does not offer the requested service");
        }
        if (booking.getCity() == null
                || provider.city() == null
                || !booking.getCity().equalsIgnoreCase(provider.city().trim())) {
            throw new ApiException(
                    HttpStatus.UNPROCESSABLE_ENTITY,
                    "PROVIDER_CITY_MISMATCH",
                    "Provider city does not match booking city");
        }
        boolean overlaps = bookingRepository.existsOverlappingActiveBookingExcluding(
                provider.id(),
                booking.getId(),
                booking.getScheduledStart(),
                booking.getScheduledEnd());
        if (overlaps) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "PROVIDER_SCHEDULE_CONFLICT",
                    "Selected provider already has an overlapping active job in this time slot");
        }

        booking.setProviderId(provider.id());
        booking.setProviderUserId(provider.userId());
        booking.setProviderName(provider.displayName());
        booking.setStatus(BookingStatus.ACCEPTED);
        booking.setUpdatedAt(Instant.now());
        Booking saved = bookingRepository.saveAndFlush(booking);

        String actionPrefix = previousStatus == BookingStatus.ACCEPTED ? "Admin reassigned: " : "Admin assigned: ";
        historyRepository.save(new BookingStatusHistory(
                saved.getId(),
                previousStatus,
                BookingStatus.ACCEPTED,
                adminId,
                actionPrefix + request.reason().trim()));

        return buildAdminDetail(saved);
    }

    @Transactional
    public AdminBookingDetailResponse cancelBooking(Jwt jwt, UUID bookingId, CancelBookingRequest request) {
        UUID adminId = BookingService.parseUserId(jwt);
        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new ResourceNotFoundException("Booking not found"));

        BookingStatus previousStatus = booking.getStatus();
        stateMachine.validateTransition(previousStatus, BookingStatus.CANCELLED);

        String reason = request.reason().trim();
        booking.setStatus(BookingStatus.CANCELLED);
        booking.setCancelReason(reason);
        booking.setUpdatedAt(Instant.now());
        Booking saved = bookingRepository.saveAndFlush(booking);

        historyRepository.save(new BookingStatusHistory(
                saved.getId(),
                previousStatus,
                BookingStatus.CANCELLED,
                adminId,
                "Admin cancelled: " + reason));

        return buildAdminDetail(saved);
    }

    @Transactional(readOnly = true)
    public AdminBookingStatsResponse getBookingStats(Instant from, Instant to) {
        Instant resolvedTo = to != null ? to : Instant.now();
        Instant resolvedFrom = from != null ? from : resolvedTo.minus(DEFAULT_STATS_WINDOW_DAYS, ChronoUnit.DAYS);
        if (resolvedFrom.isAfter(resolvedTo)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_DATE_RANGE", "from must not be after to");
        }

        List<Booking> bookings = bookingRepository.findByCreatedAtBetweenOrderByCreatedAtAsc(resolvedFrom, resolvedTo);

        Map<String, Long> countsByStatus = new LinkedHashMap<>();
        for (BookingStatus status : BookingStatus.values()) {
            countsByStatus.put(status.name(), 0L);
        }

        long completedCount = 0;
        long cancelledCount = 0;
        BigDecimal totalRevenue = BigDecimal.ZERO;
        Map<UUID, ServiceAccumulator> serviceMap = new HashMap<>();
        Map<String, DailyAccumulator> dailyMap = new TreeMap<>();

        for (Booking booking : bookings) {
            String statusKey = booking.getStatus().name();
            countsByStatus.put(statusKey, countsByStatus.getOrDefault(statusKey, 0L) + 1L);

            String dateKey = LocalDate.ofInstant(booking.getCreatedAt(), ZoneOffset.UTC).toString();
            DailyAccumulator daily = dailyMap.computeIfAbsent(dateKey, k -> new DailyAccumulator());
            daily.totalCount++;

            if (booking.getStatus() == BookingStatus.COMPLETED) {
                completedCount++;
                daily.completedCount++;
                BigDecimal amount = booking.getFinalPrice() != null
                        ? booking.getFinalPrice()
                        : booking.getEstimatedPrice();
                totalRevenue = totalRevenue.add(amount);

                ServiceAccumulator svc = serviceMap.computeIfAbsent(
                        booking.getServiceId(),
                        k -> new ServiceAccumulator(booking.getServiceId(), booking.getServiceName(), booking.getCategoryName()));
                svc.completedCount++;
                svc.revenue = svc.revenue.add(amount);
            } else if (booking.getStatus() == BookingStatus.CANCELLED) {
                cancelledCount++;
                daily.cancelledCount++;
            }
        }

        long totalBookings = bookings.size();
        BigDecimal cancellationRate = totalBookings == 0
                ? BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP)
                : BigDecimal.valueOf(cancelledCount * 100.0 / totalBookings).setScale(2, RoundingMode.HALF_UP);

        List<AdminBookingStatsResponse.TopServiceStat> topServices = serviceMap.values().stream()
                .sorted(Comparator.comparingLong(ServiceAccumulator::completedCount).reversed()
                        .thenComparing(ServiceAccumulator::revenue, Comparator.reverseOrder()))
                .limit(5)
                .map(s -> new AdminBookingStatsResponse.TopServiceStat(
                        s.serviceId,
                        s.serviceName,
                        s.categoryName,
                        s.completedCount,
                        s.revenue.setScale(2, RoundingMode.HALF_UP)))
                .toList();

        List<AdminBookingStatsResponse.DailyBookingStat> bookingsPerDay = dailyMap.entrySet().stream()
                .map(e -> new AdminBookingStatsResponse.DailyBookingStat(
                        e.getKey(),
                        e.getValue().totalCount,
                        e.getValue().completedCount,
                        e.getValue().cancelledCount))
                .toList();

        return new AdminBookingStatsResponse(
                resolvedFrom,
                resolvedTo,
                totalBookings,
                completedCount,
                cancelledCount,
                cancellationRate,
                totalRevenue.setScale(2, RoundingMode.HALF_UP),
                countsByStatus,
                topServices,
                bookingsPerDay);
    }

    private AdminBookingDetailResponse buildAdminDetail(Booking booking) {
        UUID bookingId = booking.getId();
        List<BookingImageDto> images = bookingImageRepository.findByBookingIdOrderByCreatedAtAsc(bookingId).stream()
                .map(BookingImageDto::from)
                .toList();
        List<BookingStatusHistoryDto> history = historyRepository.findByBookingIdOrderByChangedAtAsc(bookingId).stream()
                .map(BookingStatusHistoryDto::from)
                .toList();
        InvoiceResponse invoice = invoiceRepository.findByBookingId(bookingId)
                .map(InvoiceResponse::from)
                .orElse(null);
        ReviewDto review = reviewRepository.findByBookingId(bookingId)
                .map(ReviewDto::from)
                .orElse(null);
        return AdminBookingDetailResponse.from(booking, images, history, invoice, review);
    }

    private static final class ServiceAccumulator {
        final UUID serviceId;
        final String serviceName;
        final String categoryName;
        long completedCount;
        BigDecimal revenue = BigDecimal.ZERO;

        ServiceAccumulator(UUID serviceId, String serviceName, String categoryName) {
            this.serviceId = serviceId;
            this.serviceName = serviceName;
            this.categoryName = categoryName;
        }

        long completedCount() {
            return completedCount;
        }

        BigDecimal revenue() {
            return revenue;
        }
    }

    private static final class DailyAccumulator {
        long totalCount;
        long completedCount;
        long cancelledCount;
    }
}
