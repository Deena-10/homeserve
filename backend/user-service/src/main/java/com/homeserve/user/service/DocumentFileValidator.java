package com.homeserve.user.service;

import com.homeserve.user.exception.ApiException;
import org.springframework.http.HttpStatus;

public final class DocumentFileValidator {

    private DocumentFileValidator() {
    }

    public record ValidatedFile(String contentType, String extension, String sanitizedOriginalName) {
    }

    public static ValidatedFile validate(byte[] bytes, String originalFilename, long maxFileBytes) {
        if (bytes == null || bytes.length == 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "EMPTY_FILE", "Uploaded file must not be empty");
        }
        if (bytes.length > maxFileBytes) {
            throw new ApiException(
                    HttpStatus.PAYLOAD_TOO_LARGE,
                    "PAYLOAD_TOO_LARGE",
                    "File exceeds maximum allowed size of 5 MB");
        }

        DetectedType detected = detectMagicBytes(bytes);
        String safeName = sanitizeFilename(originalFilename, detected.extension);
        return new ValidatedFile(detected.contentType, detected.extension, safeName);
    }

    private static DetectedType detectMagicBytes(byte[] bytes) {
        if (bytes.length >= 5
                && bytes[0] == 0x25
                && bytes[1] == 0x50
                && bytes[2] == 0x44
                && bytes[3] == 0x46
                && bytes[4] == 0x2D) {
            return new DetectedType("application/pdf", ".pdf");
        }
        if (bytes.length >= 3
                && (bytes[0] & 0xFF) == 0xFF
                && (bytes[1] & 0xFF) == 0xD8
                && (bytes[2] & 0xFF) == 0xFF) {
            return new DetectedType("image/jpeg", ".jpg");
        }
        if (bytes.length >= 8
                && (bytes[0] & 0xFF) == 0x89
                && bytes[1] == 0x50
                && bytes[2] == 0x4E
                && bytes[3] == 0x47
                && bytes[4] == 0x0D
                && bytes[5] == 0x0A
                && bytes[6] == 0x1A
                && bytes[7] == 0x0A) {
            return new DetectedType("image/png", ".png");
        }
        throw new ApiException(
                HttpStatus.BAD_REQUEST,
                "INVALID_FILE_TYPE",
                "Only PDF, JPEG, and PNG files are allowed");
    }

    public static String sanitizeFilename(String rawFilename, String fallbackExtension) {
        if (rawFilename == null || rawFilename.isBlank()) {
            return "document" + fallbackExtension;
        }
        String base = rawFilename.replace('\\', '/');
        int lastSlash = base.lastIndexOf('/');
        if (lastSlash >= 0) {
            base = base.substring(lastSlash + 1);
        }
        String cleaned = base.replaceAll("[^a-zA-Z0-9._-]", "_").replaceAll("^\\.+", "");
        if (cleaned.isBlank()) {
            return "document" + fallbackExtension;
        }
        if (cleaned.length() > 255) {
            cleaned = cleaned.substring(cleaned.length() - 255);
        }
        return cleaned;
    }

    private record DetectedType(String contentType, String extension) {
    }
}
