import { apiClient } from './api';
import type { Category, PageResponse, ServiceItem } from '../types/catalog';

export interface SearchServicesParams {
  categoryId?: string;
  q?: string;
  page?: number;
  size?: number;
}

export async function fetchPublicCategories(): Promise<Category[]> {
  const response = await apiClient.get<Category[]>('/api/catalog/categories');
  return response.data;
}

export async function fetchPublicServices(
  params: SearchServicesParams,
): Promise<PageResponse<ServiceItem>> {
  const response = await apiClient.get<PageResponse<ServiceItem>>(
    '/api/catalog/services',
    {
      params: {
        categoryId: params.categoryId || undefined,
        q: params.q || undefined,
        page: params.page ?? 0,
        size: params.size ?? 20,
      },
    },
  );
  return response.data;
}

export async function fetchPublicService(id: string): Promise<ServiceItem> {
  const response = await apiClient.get<ServiceItem>(
    `/api/catalog/services/${id}`,
  );
  return response.data;
}

export function formatServicePrice(service: ServiceItem): string {
  if (service.pricingType === 'QUOTE') {
    return 'Quote on inspection';
  }
  const amount = `INR ${Number(service.basePrice).toFixed(2)}`;
  if (service.unit) {
    return `${amount} / ${service.unit}`;
  }
  return amount;
}
