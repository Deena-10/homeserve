package com.homeserve.booking.entity;

public enum BookingStatus {
    REQUESTED,
    ACCEPTED,
    PROVIDER_ON_THE_WAY,
    IN_PROGRESS,
    COMPLETED,
    CANCELLED,
    EXPIRED;

    public boolean isTerminal() {
        return this == COMPLETED || this == CANCELLED || this == EXPIRED;
    }
}
