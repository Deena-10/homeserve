package com.homeserve.gateway.exception;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.web.reactive.error.ErrorWebExceptionHandler;
import org.springframework.core.annotation.Order;
import org.springframework.core.io.buffer.DataBuffer;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.MediaType;
import org.springframework.http.server.reactive.ServerHttpResponse;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.List;

@Component
@Order(-2)
@RequiredArgsConstructor
public class GatewayErrorWebExceptionHandler implements ErrorWebExceptionHandler {

    private final ObjectMapper objectMapper;

    @Override
    public Mono<Void> handle(ServerWebExchange exchange, Throwable ex) {
        ServerHttpResponse response = exchange.getResponse();
        if (response.isCommitted()) {
            return Mono.error(ex);
        }

        HttpStatus status = HttpStatus.INTERNAL_SERVER_ERROR;
        String errorCode = "INTERNAL_ERROR";
        String message = "Gateway encountered an unexpected error";

        if (ex instanceof ResponseStatusException rse) {
            HttpStatusCode rawStatus = rse.getStatusCode();
            HttpStatus resolved = HttpStatus.resolve(rawStatus.value());
            if (resolved != null) {
                status = resolved;
            }
            errorCode = mapErrorCode(status);
            message = mapSafeMessage(status, rse.getReason());
        } else if (ex.getMessage() != null && ex.getMessage().contains("Connection refused")) {
            status = HttpStatus.BAD_GATEWAY;
            errorCode = "BAD_GATEWAY";
            message = "Upstream service unavailable";
        }

        response.setStatusCode(status);
        response.getHeaders().setContentType(MediaType.APPLICATION_JSON);

        ErrorBody body = new ErrorBody(
                Instant.now(),
                status.value(),
                errorCode,
                message,
                exchange.getRequest().getPath().value(),
                List.of());

        byte[] bytes;
        try {
            bytes = objectMapper.writeValueAsBytes(body);
        } catch (JsonProcessingException jsonEx) {
            bytes = ("{\"status\":" + status.value() + ",\"error\":\"" + errorCode + "\"}")
                    .getBytes(StandardCharsets.UTF_8);
        }
        DataBuffer buffer = response.bufferFactory().wrap(bytes);
        return response.writeWith(Mono.just(buffer));
    }

    private String mapErrorCode(HttpStatus status) {
        return switch (status) {
            case NOT_FOUND -> "NOT_FOUND";
            case METHOD_NOT_ALLOWED -> "METHOD_NOT_ALLOWED";
            case UNSUPPORTED_MEDIA_TYPE -> "UNSUPPORTED_MEDIA_TYPE";
            case BAD_REQUEST -> "BAD_REQUEST";
            case TOO_MANY_REQUESTS -> "RATE_LIMIT_EXCEEDED";
            case SERVICE_UNAVAILABLE -> "SERVICE_UNAVAILABLE";
            case GATEWAY_TIMEOUT -> "GATEWAY_TIMEOUT";
            default -> status.name();
        };
    }

    private String mapSafeMessage(HttpStatus status, String reason) {
        return switch (status) {
            case NOT_FOUND -> "Route not found";
            case METHOD_NOT_ALLOWED -> "HTTP method is not allowed for this endpoint";
            case UNSUPPORTED_MEDIA_TYPE -> "Unsupported media type";
            case SERVICE_UNAVAILABLE, BAD_GATEWAY, GATEWAY_TIMEOUT -> "Upstream service unavailable";
            default -> reason != null && !reason.isBlank() ? reason : status.getReasonPhrase();
        };
    }

    private record ErrorBody(
            Instant timestamp,
            int status,
            String error,
            String message,
            String path,
            List<Object> fieldErrors
    ) {
    }
}
