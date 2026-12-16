package com.homeserve.booking.client;

import com.homeserve.booking.exception.ApiException;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import java.math.BigDecimal;
import java.time.Duration;
import java.util.UUID;

@Component
public class CatalogClient {

    private final RestClient restClient;
    private final String internalApiKey;

    @Autowired
    public CatalogClient(
            @Value("${app.catalog.base-url}") String catalogBaseUrl,
            @Value("${app.catalog.connect-timeout-ms:2000}") int connectTimeoutMs,
            @Value("${app.catalog.read-timeout-ms:3000}") int readTimeoutMs,
            @Value("${app.internal-api-key}") String internalApiKey) {
        SimpleClientHttpRequestFactory requestFactory = new SimpleClientHttpRequestFactory();
        requestFactory.setConnectTimeout(Duration.ofMillis(connectTimeoutMs));
        requestFactory.setReadTimeout(Duration.ofMillis(readTimeoutMs));
        this.restClient = RestClient.builder()
                .baseUrl(catalogBaseUrl)
                .requestFactory(requestFactory)
                .build();
        this.internalApiKey = internalApiKey;
    }

    public CatalogClient(RestClient restClient, String internalApiKey) {
        this.restClient = restClient;
        this.internalApiKey = internalApiKey;
    }

    public CatalogServiceSnapshot getActiveService(UUID serviceId) {
        try {
            CatalogServiceSnapshot service = restClient.get()
                    .uri("/internal/services/{id}", serviceId)
                    .header("X-Internal-Api-Key", internalApiKey)
                    .retrieve()
                    .body(CatalogServiceSnapshot.class);
            if (service == null) {
                throw new ApiException(HttpStatus.NOT_FOUND, "SERVICE_NOT_FOUND", "Service not found");
            }
            if (!service.active()) {
                throw new ApiException(
                        HttpStatus.UNPROCESSABLE_ENTITY,
                        "SERVICE_INACTIVE",
                        "Selected service is not active");
            }
            return service;
        } catch (HttpClientErrorException.NotFound ex) {
            throw new ApiException(HttpStatus.NOT_FOUND, "SERVICE_NOT_FOUND", "Service not found");
        } catch (RestClientException ex) {
            throw new ApiException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "CATALOG_UNAVAILABLE",
                    "Unable to reach catalog-service");
        }
    }

    public record CatalogServiceSnapshot(
            UUID id,
            UUID categoryId,
            String categoryName,
            String name,
            String pricingType,
            BigDecimal basePrice,
            Integer durationMinutes,
            boolean active
    ) {
    }
}
