import { apiClient } from './api';
import type {
  AdminAuthStats,
  AdminBookingDetail,
  AdminBookingStats,
  AdminBookingSummary,
  AdminProviderStats,
  AdminUserSummary,
  BookingStatus,
} from '../types/admin';
import type { AccountStatus, Role } from '../types/auth';
import type { PageResponse } from '../types/catalog';
import type { AdminProviderSummary } from '../types/provider';

export async function fetchAdminAuthStats(): Promise<AdminAuthStats> {
  const response = await apiClient.get<AdminAuthStats>('/api/admin/auth/stats');
  return response.data;
}

export async function fetchAdminProviderStats(): Promise<AdminProviderStats> {
  const response = await apiClient.get<AdminProviderStats>(
    '/api/admin/providers/stats',
  );
  return response.data;
}

export async function fetchAdminBookingStats(params?: {
  from?: string;
  to?: string;
}): Promise<AdminBookingStats> {
  const response = await apiClient.get<AdminBookingStats>(
    '/api/admin/stats/bookings',
    {
      params: {
        from: params?.from || undefined,
        to: params?.to || undefined,
      },
    },
  );
  return response.data;
}

export async function fetchAdminUsers(params: {
  role?: Role | '';
  status?: AccountStatus | '';
  q?: string;
  page?: number;
  size?: number;
}): Promise<PageResponse<AdminUserSummary>> {
  const response = await apiClient.get<PageResponse<AdminUserSummary>>(
    '/api/admin/auth/users',
    {
      params: {
        role: params.role || undefined,
        status: params.status || undefined,
        q: params.q?.trim() || undefined,
        page: params.page ?? 0,
        size: params.size ?? 20,
      },
    },
  );
  return response.data;
}

export async function updateAdminUserStatus(
  userId: string,
  payload: { status: AccountStatus; reason?: string },
): Promise<AdminUserSummary> {
  const response = await apiClient.patch<AdminUserSummary>(
    `/api/admin/auth/users/${userId}/status`,
    payload,
  );
  return response.data;
}

export async function fetchAdminBookings(params: {
  status?: BookingStatus | '';
  city?: string;
  q?: string;
  from?: string;
  to?: string;
  page?: number;
  size?: number;
}): Promise<PageResponse<AdminBookingSummary>> {
  const response = await apiClient.get<PageResponse<AdminBookingSummary>>(
    '/api/admin/bookings',
    {
      params: {
        status: params.status || undefined,
        city: params.city?.trim() || undefined,
        q: params.q?.trim() || undefined,
        from: params.from || undefined,
        to: params.to || undefined,
        page: params.page ?? 0,
        size: params.size ?? 20,
      },
    },
  );
  return response.data;
}

export async function fetchAdminBookingDetail(
  id: string,
): Promise<AdminBookingDetail> {
  const response = await apiClient.get<AdminBookingDetail>(
    `/api/admin/bookings/${id}`,
  );
  return response.data;
}

export async function assignBookingProvider(
  bookingId: string,
  payload: { providerId: string; reason: string },
): Promise<AdminBookingDetail> {
  const response = await apiClient.patch<AdminBookingDetail>(
    `/api/admin/bookings/${bookingId}/assign`,
    payload,
  );
  return response.data;
}

export async function cancelAdminBooking(
  bookingId: string,
  reason: string,
): Promise<AdminBookingDetail> {
  const response = await apiClient.post<AdminBookingDetail>(
    `/api/admin/bookings/${bookingId}/cancel`,
    { reason },
  );
  return response.data;
}

export async function fetchEligibleProviders(
  serviceId: string,
  city: string,
): Promise<PageResponse<AdminProviderSummary>> {
  const response = await apiClient.get<PageResponse<AdminProviderSummary>>(
    '/api/admin/providers',
    {
      params: {
        status: 'APPROVED',
        serviceId,
        city,
        page: 0,
        size: 100,
      },
    },
  );
  return response.data;
}
