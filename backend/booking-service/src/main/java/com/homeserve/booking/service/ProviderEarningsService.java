package com.homeserve.booking.service;

import com.homeserve.booking.dto.ProviderEarningsResponse;
import com.homeserve.booking.entity.Booking;
import com.homeserve.booking.entity.BookingStatus;
import com.homeserve.booking.entity.Invoice;
import com.homeserve.booking.exception.ApiException;
import com.homeserve.booking.repository.BookingRepository;
import com.homeserve.booking.repository.InvoiceRepository;
import lombok.RequiredArgsConstructor;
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
import java.time.temporal.WeekFields;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.TreeMap;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class ProviderEarningsService {

    private static final int DEFAULT_WINDOW_DAYS = 30;
    private static final String BILLING_LABEL = "Pay on service (billed amount before any commission)";

    private final BookingRepository bookingRepository;
    private final InvoiceRepository invoiceRepository;

    @Transactional(readOnly = true)
    public ProviderEarningsResponse getEarnings(Jwt jwt, Instant from, Instant to, String groupBy) {
        UUID providerUserId = BookingService.parseUserId(jwt);
        Instant resolvedTo = to != null ? to : Instant.now();
        Instant resolvedFrom = from != null ? from : resolvedTo.minus(DEFAULT_WINDOW_DAYS, ChronoUnit.DAYS);
        if (resolvedFrom.isAfter(resolvedTo)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_DATE_RANGE", "from must not be after to");
        }

        String normalizedGroupBy = (groupBy == null || groupBy.isBlank())
                ? "day"
                : groupBy.trim().toLowerCase(Locale.ROOT);
        if (!normalizedGroupBy.equals("day")
                && !normalizedGroupBy.equals("week")
                && !normalizedGroupBy.equals("month")) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "INVALID_GROUP_BY",
                    "groupBy must be one of: day, week, month");
        }

        List<Booking> completedBookings = bookingRepository
                .findByProviderUserIdAndStatusAndUpdatedAtBetweenOrderByUpdatedAtDesc(
                        providerUserId,
                        BookingStatus.COMPLETED,
                        resolvedFrom,
                        resolvedTo);

        List<UUID> bookingIds = completedBookings.stream().map(Booking::getId).toList();
        Map<UUID, Invoice> invoicesByBooking = bookingIds.isEmpty()
                ? Map.of()
                : invoiceRepository.findByBookingIdIn(bookingIds).stream()
                        .collect(Collectors.toMap(Invoice::getBookingId, Function.identity()));

        BigDecimal totalBilled = BigDecimal.ZERO;
        Map<String, PeriodAccumulator> seriesMap = new TreeMap<>();
        List<ProviderEarningsResponse.CompletedJobItem> jobs = new java.util.ArrayList<>(completedBookings.size());

        for (Booking booking : completedBookings) {
            BigDecimal billedAmount = (booking.getFinalPrice() != null
                    ? booking.getFinalPrice()
                    : booking.getEstimatedPrice())
                    .setScale(2, RoundingMode.HALF_UP);
            totalBilled = totalBilled.add(billedAmount);

            String periodKey = formatPeriod(booking.getUpdatedAt(), normalizedGroupBy);
            PeriodAccumulator acc = seriesMap.computeIfAbsent(periodKey, k -> new PeriodAccumulator());
            acc.billedAmount = acc.billedAmount.add(billedAmount);
            acc.jobCount++;

            Invoice invoice = invoicesByBooking.get(booking.getId());
            jobs.add(new ProviderEarningsResponse.CompletedJobItem(
                    booking.getId(),
                    booking.getServiceName(),
                    booking.getCustomerName(),
                    booking.getScheduledStart(),
                    booking.getUpdatedAt(),
                    billedAmount,
                    invoice != null ? invoice.getId() : null,
                    invoice != null ? invoice.getInvoiceNumber() : null));
        }

        long count = completedBookings.size();
        BigDecimal average = count == 0
                ? BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP)
                : totalBilled.divide(BigDecimal.valueOf(count), 2, RoundingMode.HALF_UP);

        List<ProviderEarningsResponse.EarningsPeriodPoint> series = seriesMap.entrySet().stream()
                .map(e -> new ProviderEarningsResponse.EarningsPeriodPoint(
                        e.getKey(),
                        e.getValue().billedAmount.setScale(2, RoundingMode.HALF_UP),
                        e.getValue().jobCount))
                .toList();

        return new ProviderEarningsResponse(
                resolvedFrom,
                resolvedTo,
                normalizedGroupBy,
                BILLING_LABEL,
                totalBilled.setScale(2, RoundingMode.HALF_UP),
                count,
                average,
                series,
                jobs);
    }

    private String formatPeriod(Instant instant, String groupBy) {
        LocalDate date = LocalDate.ofInstant(instant, ZoneOffset.UTC);
        return switch (groupBy) {
            case "week" -> {
                int year = date.get(WeekFields.ISO.weekBasedYear());
                int week = date.get(WeekFields.ISO.weekOfWeekBasedYear());
                yield String.format("%d-W%02d", year, week);
            }
            case "month" -> String.format("%d-%02d", date.getYear(), date.getMonthValue());
            default -> date.toString();
        };
    }

    private static final class PeriodAccumulator {
        BigDecimal billedAmount = BigDecimal.ZERO;
        long jobCount;
    }
}
