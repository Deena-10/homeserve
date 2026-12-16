package com.homeserve.booking.client;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import java.time.Duration;
import java.util.UUID;

@Component
public class AuthServiceClient {

    private final RestClient restClient;
    private final String internalApiKey;

    @Autowired
    public AuthServiceClient(
            @Value("${app.auth.base-url}") String authBaseUrl,
            @Value("${app.auth.connect-timeout-ms:2000}") int connectTimeoutMs,
            @Value("${app.auth.read-timeout-ms:3000}") int readTimeoutMs,
            @Value("${app.internal-api-key}") String internalApiKey) {
        SimpleClientHttpRequestFactory requestFactory = new SimpleClientHttpRequestFactory();
        requestFactory.setConnectTimeout(Duration.ofMillis(connectTimeoutMs));
        requestFactory.setReadTimeout(Duration.ofMillis(readTimeoutMs));
        this.restClient = RestClient.builder()
                .baseUrl(authBaseUrl)
                .requestFactory(requestFactory)
                .build();
        this.internalApiKey = internalApiKey;
    }

    public AuthServiceClient(RestClient restClient, String internalApiKey) {
        this.restClient = restClient;
        this.internalApiKey = internalApiKey;
    }

    public UserServiceClient.InternalUserSummary getUserSummaryOrNull(UUID userId) {
        try {
            return restClient.get()
                    .uri("/internal/users/{id}", userId)
                    .header("X-Internal-Api-Key", internalApiKey)
                    .retrieve()
                    .body(UserServiceClient.InternalUserSummary.class);
        } catch (RestClientException ex) {
            return null;
        }
    }
}
