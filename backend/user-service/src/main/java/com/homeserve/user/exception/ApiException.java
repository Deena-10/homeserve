package com.homeserve.user.exception;

import org.springframework.http.HttpStatus;

import java.util.List;

public class ApiException extends RuntimeException {

    private final HttpStatus status;
    private final String errorCode;
    private final List<String> unmetRequirements;

    public ApiException(HttpStatus status, String errorCode, String message) {
        this(status, errorCode, message, List.of());
    }

    public ApiException(HttpStatus status, String errorCode, String message, List<String> unmetRequirements) {
        super(message);
        this.status = status;
        this.errorCode = errorCode;
        this.unmetRequirements = unmetRequirements == null ? List.of() : List.copyOf(unmetRequirements);
    }

    public HttpStatus getStatus() {
        return status;
    }

    public String getErrorCode() {
        return errorCode;
    }

    public List<String> getUnmetRequirements() {
        return unmetRequirements;
    }
}
