package com.homeserve.user.client;

import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withServerError;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

class CatalogClientTest {

    @Test
    void fetchesBatchSummariesAndLeavesUnknownIdsAbsent() {
        RestClient.Builder builder = RestClient.builder().baseUrl("http://catalog-service:8083");
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        CatalogClient client = new CatalogClient(builder.build(), "secret-key");

        UUID knownId = UUID.fromString("22222222-2222-2222-2222-222222222101");
        UUID missingId = UUID.fromString("22222222-2222-2222-2222-222222222999");

        server.expect(requestTo(containsString("/internal/services?ids=")))
                .andExpect(header("X-Internal-Api-Key", "secret-key"))
                .andRespond(withSuccess("""
                        [
                          {
                            "id": "22222222-2222-2222-2222-222222222101",
                            "name": "[Sample] Ceiling Fan Repair",
                            "categoryName": "Electrical",
                            "active": true
                          }
                        ]
                        """, MediaType.APPLICATION_JSON));

        Map<UUID, CatalogClient.CatalogServiceItem> result = client.getServiceSummaries(List.of(knownId, missingId));

        assertThat(result).containsKey(knownId);
        assertThat(result).doesNotContainKey(missingId);
        assertThat(result.get(knownId).name()).isEqualTo("[Sample] Ceiling Fan Repair");
        assertThat(result.get(knownId).categoryName()).isEqualTo("Electrical");
        server.verify();
    }

    @Test
    void returnsEmptyMapWhenCatalogCallFails() {
        RestClient.Builder builder = RestClient.builder().baseUrl("http://catalog-service:8083");
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        CatalogClient client = new CatalogClient(builder.build(), "secret-key");

        UUID serviceId = UUID.randomUUID();
        server.expect(requestTo(containsString("/internal/services?ids=")))
                .andRespond(withServerError());

        Map<UUID, CatalogClient.CatalogServiceItem> result = client.getServiceSummaries(List.of(serviceId));

        assertThat(result).isEmpty();
        server.verify();
    }
}
