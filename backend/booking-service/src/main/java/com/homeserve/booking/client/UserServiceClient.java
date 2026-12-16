package com.homeserve.booking.client;

import com.homeserve.booking.entity.AddressSnapshot;
import com.homeserve.booking.exception.ApiException;
import com.homeserve.booking.exception.ResourceNotFoundException;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import java.net.http.HttpClient;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Component
public class UserServiceClient {

    private final RestClient restClient;
    private final String internalApiKey;

    @Autowired
    public UserServiceClient(
            @Value("${app.user.base-url}") String userBaseUrl,
            @Value("${app.user.connect-timeout-ms:2000}") int connectTimeoutMs,
            @Value("${app.user.read-timeout-ms:3000}") int readTimeoutMs,
            @Value("${app.internal-api-key}") String internalApiKey) {
        HttpClient httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofMillis(connectTimeoutMs))
                .build();
        JdkClientHttpRequestFactory requestFactory = new JdkClientHttpRequestFactory(httpClient);
        requestFactory.setReadTimeout(Duration.ofMillis(readTimeoutMs));
        this.restClient = RestClient.builder()
                .baseUrl(userBaseUrl)
                .requestFactory(requestFactory)
                .build();
        this.internalApiKey = internalApiKey;
    }

    public UserServiceClient(RestClient restClient, String internalApiKey) {
        this.restClient = restClient;
        this.internalApiKey = internalApiKey;
    }

    public AddressSnapshot getOwnedAddress(UUID addressId, UUID userId) {
        try {
            AddressSnapshot address = restClient.get()
                    .uri(uriBuilder -> uriBuilder
                            .path("/internal/addresses/{id}")
                            .queryParam("userId", userId)
                            .build(addressId))
                    .header("X-Internal-Api-Key", internalApiKey)
                    .retrieve()
                    .body(AddressSnapshot.class);
            if (address == null) {
                throw new ResourceNotFoundException("Address not found");
            }
            return address;
        } catch (HttpClientErrorException.NotFound ex) {
            throw new ResourceNotFoundException("Address not found");
        } catch (RestClientException ex) {
            throw new ApiException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "USER_SERVICE_UNAVAILABLE",
                    "Unable to verify customer address");
        }
    }

    public InternalUserSummary getUserSummaryOrNull(UUID userId) {
        try {
            return restClient.get()
                    .uri("/internal/users/{id}", userId)
                    .header("X-Internal-Api-Key", internalApiKey)
                    .retrieve()
                    .body(InternalUserSummary.class);
        } catch (RestClientException ex) {
            return null;
        }
    }

    public InternalProviderSummary getProviderSummary(UUID providerOrUserId) {
        try {
            InternalProviderSummary provider = restClient.get()
                    .uri("/internal/providers/{id}", providerOrUserId)
                    .header("X-Internal-Api-Key", internalApiKey)
                    .retrieve()
                    .body(InternalProviderSummary.class);
            if (provider == null) {
                throw new ResourceNotFoundException("Provider profile not found");
            }
            return provider;
        } catch (HttpClientErrorException.NotFound ex) {
            throw new ResourceNotFoundException("Provider profile not found");
        } catch (RestClientException ex) {
            throw new ApiException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "USER_SERVICE_UNAVAILABLE",
                    "Unable to verify provider profile");
        }
    }

    public void updateProviderRating(UUID providerId, int rating) {
        try {
            restClient.patch()
                    .uri("/internal/providers/{id}/rating", providerId)
                    .header("X-Internal-Api-Key", internalApiKey)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(Map.of("rating", rating))
                    .retrieve()
                    .toBodilessEntity();
        } catch (HttpClientErrorException.NotFound ex) {
            throw new ResourceNotFoundException("Provider profile not found");
        } catch (RestClientException ex) {
            throw new ApiException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "USER_SERVICE_UNAVAILABLE",
                    "Unable to update provider rating");
        }
    }

    public record InternalUserSummary(
            UUID id,
            String name,
            String email,
            String phone
    ) {
    }

    public record InternalProviderSummary(
            UUID id,
            UUID userId,
            String displayName,
            String city,
            String verificationStatus,
            boolean online,
            List<UUID> offeredServiceIds
    ) {
    }
}
