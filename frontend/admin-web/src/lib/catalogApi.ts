import { apiClient } from './api';
import type {
  Category,
  CategoryPayload,
  PageResponse,
  ServiceItem,
  ServicePayload,
} from '../types/catalog';

export interface AdminServicesQuery {
  categoryId?: string;
  q?: string;
  active?: boolean;
  page?: number;
  size?: number;
}

export async function fetchAdminCategories(): Promise<Category[]> {
  const response = await apiClient.get<Category[]>(
    '/api/admin/catalog/categories',
  );
  return response.data;
}

export async function createCategory(
  payload: CategoryPayload,
): Promise<Category> {
  const response = await apiClient.post<Category>(
    '/api/admin/catalog/categories',
    payload,
  );
  return response.data;
}

export async function updateCategory(
  id: string,
  payload: CategoryPayload,
): Promise<Category> {
  const response = await apiClient.put<Category>(
    `/api/admin/catalog/categories/${id}`,
    payload,
  );
  return response.data;
}

export async function deactivateCategory(id: string): Promise<void> {
  await apiClient.delete(`/api/admin/catalog/categories/${id}`);
}

export async function fetchAdminServices(
  params: AdminServicesQuery,
): Promise<PageResponse<ServiceItem>> {
  const response = await apiClient.get<PageResponse<ServiceItem>>(
    '/api/admin/catalog/services',
    {
      params: {
        categoryId: params.categoryId || undefined,
        q: params.q || undefined,
        active: params.active,
        page: params.page ?? 0,
        size: params.size ?? 20,
      },
    },
  );
  return response.data;
}

export async function createService(
  payload: ServicePayload,
): Promise<ServiceItem> {
  const response = await apiClient.post<ServiceItem>(
    '/api/admin/catalog/services',
    payload,
  );
  return response.data;
}

export async function updateService(
  id: string,
  payload: ServicePayload,
): Promise<ServiceItem> {
  const response = await apiClient.put<ServiceItem>(
    `/api/admin/catalog/services/${id}`,
    payload,
  );
  return response.data;
}

export async function deactivateService(id: string): Promise<void> {
  await apiClient.delete(`/api/admin/catalog/services/${id}`);
}
