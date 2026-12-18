package com.homeserve.booking.controller;

import com.homeserve.booking.dto.BookingDetailResponse;
import com.homeserve.booking.dto.BookingImageDto;
import com.homeserve.booking.dto.BookingSummaryResponse;
import com.homeserve.booking.dto.CancelBookingRequest;
import com.homeserve.booking.dto.CreateBookingRequest;
import com.homeserve.booking.dto.PageResponse;
import com.homeserve.booking.entity.BookingStatus;
import com.homeserve.booking.service.BookingService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/bookings")
@RequiredArgsConstructor
public class BookingController {

    private final BookingService bookingService;

    @PostMapping
    @PreAuthorize("hasRole('CUSTOMER')")
    public ResponseEntity<BookingDetailResponse> createBooking(
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody CreateBookingRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(bookingService.createBooking(jwt, request));
    }

    @GetMapping("/my")
    @PreAuthorize("hasAnyRole('CUSTOMER','PROVIDER')")
    public PageResponse<BookingSummaryResponse> getMyBookings(
            @AuthenticationPrincipal Jwt jwt,
            @RequestParam(required = false) List<BookingStatus> status,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return bookingService.getMyBookings(jwt, status, page, size);
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('CUSTOMER','PROVIDER','ADMIN')")
    public BookingDetailResponse getBookingDetail(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID id) {
        return bookingService.getBookingDetail(jwt, id);
    }

    @PostMapping("/{id}/cancel")
    @PreAuthorize("hasAnyRole('CUSTOMER','PROVIDER')")
    public BookingDetailResponse cancelBooking(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID id,
            @Valid @RequestBody CancelBookingRequest request) {
        return bookingService.cancelBooking(jwt, id, request);
    }

    @PostMapping(value = "/{id}/images", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasRole('CUSTOMER')")
    public ResponseEntity<BookingImageDto> uploadImage(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID id,
            @RequestParam("file") MultipartFile file) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(bookingService.uploadProblemPhoto(jwt, id, file));
    }

    @GetMapping("/{id}/images/{imageId}/file")
    @PreAuthorize("hasAnyRole('CUSTOMER','PROVIDER','ADMIN')")
    public ResponseEntity<byte[]> downloadImage(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID id,
            @PathVariable UUID imageId) {
        BookingService.ImageDownload download = bookingService.downloadProblemPhoto(jwt, id, imageId);
        ContentDisposition disposition = ContentDisposition.attachment()
                .filename(download.filename(), StandardCharsets.UTF_8)
                .build();
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, disposition.toString())
                .header("X-Content-Type-Options", "nosniff")
                .contentType(MediaType.parseMediaType(download.contentType()))
                .contentLength(download.bytes().length)
                .body(download.bytes());
    }

    @DeleteMapping("/{id}/images/{imageId}")
    @PreAuthorize("hasRole('CUSTOMER')")
    public ResponseEntity<Void> deleteImage(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID id,
            @PathVariable UUID imageId) {
        bookingService.deleteProblemPhoto(jwt, id, imageId);
        return ResponseEntity.noContent().build();
    }
}
