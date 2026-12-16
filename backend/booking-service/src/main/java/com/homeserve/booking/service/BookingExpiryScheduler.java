package com.homeserve.booking.service;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
public class BookingExpiryScheduler {

    private final ProviderBookingService providerBookingService;

    public BookingExpiryScheduler(ProviderBookingService providerBookingService) {
        this.providerBookingService = providerBookingService;
    }

    @Scheduled(fixedDelayString = "${app.booking.expiry-check-interval-ms:60000}")
    public void runExpirySweep() {
        providerBookingService.expireStaleRequests();
    }
}
