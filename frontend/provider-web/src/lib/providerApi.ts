import axios from 'axios';
import { apiClient } from './api';
import type {
  CatalogServiceOption,
  DocumentType,
  PageResponse,
  ProviderAvailabilitySlot,
  ProviderDocument,
  ProviderProfile,
  ProviderProfilePayload,
  ProviderServiceInput,
  ProviderServiceItem,
  UserAccountProfile,
} from '../types/provider';

export async function fetchMyAccountProfile(): Promise<UserAccountProfile> {
  const response = await apiClient.get<UserAccountProfile>('/api/users/me');
  return response.data;
}

export async function fetchMyProviderProfile(): Promise<ProviderProfile | null> {
  try {
    const response = await apiClient.get<ProviderProfile>(
      '/api/provider/profile',
    );
    return response.data;
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 404) {
      return null;
    }
    throw error;
  }
}

export async function createProviderProfile(
  payload: ProviderProfilePayload,
): Promise<ProviderProfile> {
  const response = await apiClient.post<ProviderProfile>(
    '/api/provider/profile',
    payload,
  );
  return response.data;
}

export async function updateProviderProfile(
  payload: ProviderProfilePayload,
): Promise<ProviderProfile> {
  const response = await apiClient.put<ProviderProfile>(
    '/api/provider/profile',
    payload,
  );
  return response.data;
}

export async function fetchCatalogServiceOptions(): Promise<
  CatalogServiceOption[]
> {
  const response = await apiClient.get<PageResponse<CatalogServiceOption>>(
    '/api/catalog/services',
    { params: { page: 0, size: 100 } },
  );
  return response.data.content;
}

export async function updateProviderServices(
  items: ProviderServiceInput[],
): Promise<ProviderServiceItem[]> {
  const response = await apiClient.put<ProviderServiceItem[]>(
    '/api/provider/services',
    { items },
  );
  return response.data;
}

export async function uploadProviderDocument(
  docType: DocumentType,
  file: File,
): Promise<ProviderDocument> {
  const formData = new FormData();
  formData.append('docType', docType);
  formData.append('file', file);
  const response = await apiClient.post<ProviderDocument>(
    '/api/provider/documents',
    formData,
    {
      headers: { 'Content-Type': 'multipart/form-data' },
    },
  );
  return response.data;
}

export async function downloadMyProviderDocument(
  docId: string,
  filename: string,
): Promise<void> {
  const response = await apiClient.get<Blob>(
    `/api/provider/documents/${docId}/file`,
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

export async function deleteProviderDocument(docId: string): Promise<void> {
  await apiClient.delete(`/api/provider/documents/${docId}`);
}

export async function resubmitProviderVerification(): Promise<ProviderProfile> {
  const response = await apiClient.post<ProviderProfile>(
    '/api/provider/verification/resubmit',
  );
  return response.data;
}

export async function updateProviderAvailability(
  slots: ProviderAvailabilitySlot[],
): Promise<ProviderAvailabilitySlot[]> {
  const response = await apiClient.put<ProviderAvailabilitySlot[]>(
    '/api/provider/availability',
    { slots },
  );
  return response.data;
}

export async function toggleProviderOnline(
  online: boolean,
): Promise<ProviderProfile> {
  const response = await apiClient.patch<ProviderProfile>(
    '/api/provider/online',
    { online },
  );
  return response.data;
}
