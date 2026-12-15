package com.homeserve.user.exception;

import java.time.Instant;
import java.util.List;

public record ErrorResponse(
        Instant timestamp,
        int status,
        String error,
        String message,
        String path,
        List<FieldErrorDetail> fieldErrors,
        List<String> unmetRequirements
) {
    public ErrorResponse(
            Instant timestamp,
            int status,
            String error,
            String message,
            String path,
            List<FieldErrorDetail> fieldErrors) {
        this(timestamp, status, error, message, path, fieldErrors, List.of());
    }

    public record FieldErrorDetail(String field, String message) {
    }
}
