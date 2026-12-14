package com.homeserve.user.service;

import com.homeserve.user.exception.ApiException;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

import java.nio.charset.StandardCharsets;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class DocumentFileValidatorTest {

    private static final long FIVE_MB = 5L * 1024 * 1024;

    @Test
    void acceptsPdfJpegAndPngMagicBytesAndSanitizesFilename() {
        byte[] pdf = "%PDF-1.4\n%sample".getBytes(StandardCharsets.US_ASCII);
        var pdfResult = DocumentFileValidator.validate(pdf, "../../secret\\aadhaar card.pdf", FIVE_MB);
        assertThat(pdfResult.contentType()).isEqualTo("application/pdf");
        assertThat(pdfResult.extension()).isEqualTo(".pdf");
        assertThat(pdfResult.sanitizedOriginalName()).isEqualTo("aadhaar_card.pdf");

        byte[] jpeg = new byte[]{(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, (byte) 0xE0, 0x00};
        var jpegResult = DocumentFileValidator.validate(jpeg, "photo.jpeg", FIVE_MB);
        assertThat(jpegResult.contentType()).isEqualTo("image/jpeg");
        assertThat(jpegResult.extension()).isEqualTo(".jpg");

        byte[] png = new byte[]{(byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00};
        var pngResult = DocumentFileValidator.validate(png, "cert.png", FIVE_MB);
        assertThat(pngResult.contentType()).isEqualTo("image/png");
        assertThat(pngResult.extension()).isEqualTo(".png");
    }

    @Test
    void rejectsSpoofedExtensionAndOversizedOrEmptyFiles() {
        byte[] textDisguisedAsPdf = "not really a pdf".getBytes(StandardCharsets.UTF_8);
        assertThatThrownBy(() -> DocumentFileValidator.validate(textDisguisedAsPdf, "fake.pdf", FIVE_MB))
                .isInstanceOf(ApiException.class)
                .extracting(ex -> ((ApiException) ex).getErrorCode())
                .isEqualTo("INVALID_FILE_TYPE");

        assertThatThrownBy(() -> DocumentFileValidator.validate(new byte[0], "empty.pdf", FIVE_MB))
                .isInstanceOf(ApiException.class)
                .extracting(ex -> ((ApiException) ex).getErrorCode())
                .isEqualTo("EMPTY_FILE");

        byte[] oversized = new byte[1024];
        assertThatThrownBy(() -> DocumentFileValidator.validate(oversized, "big.pdf", 512))
                .isInstanceOf(ApiException.class)
                .extracting(ex -> ((ApiException) ex).getStatus())
                .isEqualTo(HttpStatus.PAYLOAD_TOO_LARGE);
    }
}
