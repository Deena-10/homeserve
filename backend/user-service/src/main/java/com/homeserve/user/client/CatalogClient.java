package com.homeserve.user.client;

import com.homeserve.user.exception.ApiException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.HttpStatus;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import java.time.Duration;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.stream.Collectors;

@Slf4j
@Component
public class CatalogClient {

    private static final int MAX_BATCH_IDS = 100;
    private static final ParameterizedTypeReference<List<CatalogServiceItem>> SERVICE_LIST_TYPE =
            new ParameterizedTypeReference<>() {};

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

    public Map<UUID, CatalogServiceItem> getServiceSummaries(Collection<UUID> serviceIds) {
        if (serviceIds == null || serviceIds.isEmpty()) {
            return Map.of();
        }
        List<UUID> uniqueIds = serviceIds.stream()
                .filter(Objects::nonNull)
                .distinct()
                .toList();
        if (uniqueIds.isEmpty()) {
            return Map.of();
        }

        Map<UUID, CatalogServiceItem> result = new LinkedHashMap<>();
        try {
            for (int start = 0; start < uniqueIds.size(); start += MAX_BATCH_IDS) {
                int end = Math.min(start + MAX_BATCH_IDS, uniqueIds.size());
                String idsParam = uniqueIds.subList(start, end).stream()
                        .map(UUID::toString)
                        .collect(Collectors.joining(","));
                List<CatalogServiceItem> items = restClient.get()
                        .uri(uriBuilder -> uriBuilder.path("/internal/services")
                                .queryParam("ids", idsParam)
                                .build())
                        .header("X-Internal-Api-Key", internalApiKey)
                        .retrieve()
                        .body(SERVICE_LIST_TYPE);
                if (items != null) {
                    for (CatalogServiceItem item : items) {
                        if (item != null && item.id() != null) {
                            result.put(item.id(), item);
                        }
                    }
                }
            }
            return result;
        } catch (RestClientException ex) {
            log.warn("Unable to resolve catalog service names; falling back to placeholder names", ex);
            return Map.of();
        }
    }

    public record CatalogServiceItem(UUID id, String name, String categoryName, boolean active) {
    }
}
