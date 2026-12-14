import { apiClient } from './api';
import type { PageResponse } from '../types/catalog';
import type {
  AdminProviderDetail,
  AdminProviderSummary,
  VerificationStatus,
  VerifyProviderPayload,
} from '../types/provider';

export async function fetchAdminProviders(
  status?: VerificationStatus,
  page = 0,
  size = 20,
): Promise<PageResponse<AdminProviderSummary>> {
  const response = await apiClient.get<PageResponse<AdminProviderSummary>>(
    '/api/admin/providers',
    {
      params: {
        status: status || undefined,
        page,
        size,
      },
    },
  );
  return response.data;
}

export async function fetchAdminProviderDetail(
  id: string,
): Promise<AdminProviderDetail> {
  const response = await apiClient.get<AdminProviderDetail>(
    `/api/admin/providers/${id}`,
  );
  return response.data;
}

export async function downloadAdminProviderDocument(
  providerId: string,
  docId: string,
  filename: string,
): Promise<void> {
  const response = await apiClient.get<Blob>(
    `/api/admin/providers/${providerId}/documents/${docId}/file`,
    { responseType: 'blob' },
  );
  const url = URL.createObjectURL(response.data);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export async function verifyAdminProvider(
  id: string,
  payload: VerifyProviderPayload,
): Promise<AdminProviderDetail> {
  const response = await apiClient.patch<AdminProviderDetail>(
    `/api/admin/providers/${id}/verification`,
    payload,
  );
  return response.data;
}
