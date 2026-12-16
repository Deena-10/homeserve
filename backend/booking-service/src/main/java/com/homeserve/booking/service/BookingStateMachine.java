package com.homeserve.booking.service;

import com.homeserve.booking.entity.BookingStatus;
import com.homeserve.booking.exception.ApiException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

import java.util.EnumMap;
import java.util.EnumSet;
import java.util.Map;
import java.util.Set;

@Component
public class BookingStateMachine {

    private static final Map<BookingStatus, Set<BookingStatus>> ALLOWED_TRANSITIONS = buildTransitions();

    private static Map<BookingStatus, Set<BookingStatus>> buildTransitions() {
        Map<BookingStatus, Set<BookingStatus>> map = new EnumMap<>(BookingStatus.class);
        map.put(BookingStatus.REQUESTED, EnumSet.of(
                BookingStatus.ACCEPTED,
                BookingStatus.CANCELLED,
                BookingStatus.EXPIRED));
        map.put(BookingStatus.ACCEPTED, EnumSet.of(
                BookingStatus.PROVIDER_ON_THE_WAY,
                BookingStatus.CANCELLED));
        map.put(BookingStatus.PROVIDER_ON_THE_WAY, EnumSet.of(
                BookingStatus.IN_PROGRESS,
                BookingStatus.CANCELLED));
        map.put(BookingStatus.IN_PROGRESS, EnumSet.of(
                BookingStatus.COMPLETED));
        map.put(BookingStatus.COMPLETED, EnumSet.noneOf(BookingStatus.class));
        map.put(BookingStatus.CANCELLED, EnumSet.noneOf(BookingStatus.class));
        map.put(BookingStatus.EXPIRED, EnumSet.noneOf(BookingStatus.class));
        return map;
    }

    public boolean canTransition(BookingStatus from, BookingStatus to) {
        if (from == null || to == null) {
            return false;
        }
        return ALLOWED_TRANSITIONS.getOrDefault(from, EnumSet.noneOf(BookingStatus.class)).contains(to);
    }

    public void validateTransition(BookingStatus from, BookingStatus to) {
        if (!canTransition(from, to)) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "INVALID_STATUS_TRANSITION",
                    "Cannot transition booking from " + from + " to " + to);
        }
    }
}
