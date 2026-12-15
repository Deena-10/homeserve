package com.homeserve.user.dto;

import com.homeserve.user.client.CatalogClient;
import com.homeserve.user.entity.ProviderService;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

public record ProviderServiceDto(
        UUID serviceId,
        String serviceName,
        String categoryName,
        BigDecimal customPrice
) {
    public static final String UNAVAILABLE_SERVICE_NAME = "Unavailable service";

    public static ProviderServiceDto from(
            ProviderService entity,
            Map<UUID, CatalogClient.CatalogServiceItem> summaries) {
        CatalogClient.CatalogServiceItem summary = summaries == null ? null : summaries.get(entity.getServiceId());
        String serviceName = summary != null && summary.name() != null && !summary.name().isBlank()
                ? summary.name()
                : UNAVAILABLE_SERVICE_NAME;
        String categoryName = summary != null ? summary.categoryName() : null;
        return new ProviderServiceDto(entity.getServiceId(), serviceName, categoryName, entity.getCustomPrice());
    }

    public static List<ProviderServiceDto> enrich(List<ProviderService> entries, CatalogClient catalogClient) {
        if (entries == null || entries.isEmpty()) {
            return List.of();
        }
        Map<UUID, CatalogClient.CatalogServiceItem> summaries = fetchSafely(entries, catalogClient);
        return entries.stream()
                .map(entry -> from(entry, summaries))
                .toList();
    }

    public static Map<UUID, List<ProviderServiceDto>> enrichByProvider(
            List<ProviderService> entries,
            CatalogClient catalogClient) {
        if (entries == null || entries.isEmpty()) {
            return Map.of();
        }
        Map<UUID, CatalogClient.CatalogServiceItem> summaries = fetchSafely(entries, catalogClient);
        return entries.stream()
                .collect(Collectors.groupingBy(
                        ProviderService::getProviderId,
                        Collectors.mapping(entry -> from(entry, summaries), Collectors.toList())));
    }

    private static Map<UUID, CatalogClient.CatalogServiceItem> fetchSafely(
            List<ProviderService> entries,
            CatalogClient catalogClient) {
        Set<UUID> serviceIds = entries.stream()
                .map(ProviderService::getServiceId)
                .collect(Collectors.toSet());
        if (serviceIds.isEmpty()) {
            return Map.of();
        }
        try {
            Map<UUID, CatalogClient.CatalogServiceItem> summaries = catalogClient.getServiceSummaries(serviceIds);
            return summaries == null ? Map.of() : summaries;
        } catch (RuntimeException ex) {
            return Map.of();
        }
    }
}
