package com.homeserve.user.client;

import com.homeserve.user.exception.ApiException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import java.time.Duration;
import java.util.UUID;

@Component
public class CatalogClient {

    private final RestClient restClient;
    private final String internalApiKey;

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

    public CatalogServiceItem getRequiredActiveService(UUID serviceId) {
        try {
            CatalogServiceItem item = restClient.get()
                    .uri("/internal/services/{id}", serviceId)
                    .header("X-Internal-Api-Key", internalApiKey)
                    .retrieve()
                    .body(CatalogServiceItem.class);
            if (item == null || !item.active()) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_SERVICE", "Service is inactive or unavailable");
            }
            return item;
        } catch (HttpClientErrorException.NotFound ex) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_SERVICE", "Service not found: " + serviceId);
        } catch (RestClientException ex) {
            throw new ApiException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "CATALOG_UNAVAILABLE",
                    "Unable to verify service with catalog-service");
        }
    }

    public record CatalogServiceItem(UUID id, String name, boolean active) {
    }
}
