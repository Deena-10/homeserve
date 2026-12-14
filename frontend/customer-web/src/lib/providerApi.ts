import { apiClient } from './api';
import type { PageResponse } from '../types/catalog';
import type { PublicProviderSummary } from '../types/provider';

export async function fetchApprovedProviders(
  serviceId: string,
  city?: string,
): Promise<PageResponse<PublicProviderSummary>> {
  const response = await apiClient.get<PageResponse<PublicProviderSummary>>(
    '/api/providers',
    {
      params: {
        serviceId,
        city: city?.trim() || undefined,
        page: 0,
        size: 20,
      },
    },
  );
  return response.data;
}
