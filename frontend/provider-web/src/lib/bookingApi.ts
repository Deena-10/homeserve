import { apiClient } from './api';
import type {
  BookingDetail,
  BookingStatus,
  BookingSummary,
  EarningsGroupBy,
  InvoiceDto,
  PageResponse,
  ProviderBookingRequest,
  ProviderEarningsResponse,
  RecentCustomer,
  ReviewDto,
} from '../types/booking';

export async function fetchOpenBookingRequests(
  page = 0,
  size = 10,
): Promise<PageResponse<ProviderBookingRequest>> {
  const response = await apiClient.get<PageResponse<ProviderBookingRequest>>(
    `/api/provider/bookings/requests?page=${page}&size=${size}`,
  );
  return response.data;
}

export async function fetchProviderBookings(params: {
  statuses?: BookingStatus[];
  page?: number;
  size?: number;
}): Promise<PageResponse<BookingSummary>> {
  const query = new URLSearchParams();
  query.set('page', String(params.page ?? 0));
  query.set('size', String(params.size ?? 20));
  if (params.statuses && params.statuses.length > 0) {
    for (const status of params.statuses) {
      query.append('status', status);
    }
  }
  const response = await apiClient.get<PageResponse<BookingSummary>>(
    `/api/bookings/my?${query.toString()}`,
  );
  return response.data;
}

export async function fetchJobDetail(id: string): Promise<BookingDetail> {
  const response = await apiClient.get<BookingDetail>(`/api/bookings/${id}`);
  return response.data;
}

export async function acceptBookingRequest(id: string): Promise<BookingDetail> {
  const response = await apiClient.post<BookingDetail>(
    `/api/provider/bookings/${id}/accept`,
  );
  return response.data;
}

export async function rejectBookingRequest(id: string): Promise<void> {
  await apiClient.post(`/api/provider/bookings/${id}/reject`);
}

export async function updateJobStatus(
  id: string,
  payload: {
    status: 'PROVIDER_ON_THE_WAY' | 'IN_PROGRESS' | 'COMPLETED';
    otp?: string;
    note?: string;
    finalPrice?: number;
  },
): Promise<BookingDetail> {
  const response = await apiClient.post<BookingDetail>(
    `/api/provider/bookings/${id}/status`,
    payload,
  );
  return response.data;
}

export async function cancelJob(
  id: string,
  reason: string,
): Promise<BookingDetail> {
  const response = await apiClient.post<BookingDetail>(
    `/api/bookings/${id}/cancel`,
    { reason },
  );
  return response.data;
}

export async function downloadJobImage(
  bookingId: string,
  imageId: string,
  filename: string,
): Promise<void> {
  const response = await apiClient.get<Blob>(
    `/api/bookings/${bookingId}/images/${imageId}/file`,
    { responseType: 'blob' },
  );
  const url = window.URL.createObjectURL(response.data);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}

export async function fetchRecentCustomers(
  page = 0,
  size = 20,
): Promise<PageResponse<RecentCustomer>> {
  const response = await apiClient.get<PageResponse<RecentCustomer>>(
    `/api/provider/bookings/recent-customers?page=${page}&size=${size}`,
  );
  return response.data;
}

export async function fetchJobInvoice(bookingId: string): Promise<InvoiceDto> {
  const response = await apiClient.get<InvoiceDto>(
    `/api/bookings/${bookingId}/invoice`,
  );
  return response.data;
}

export async function fetchMyReviews(
  page = 0,
  size = 20,
): Promise<PageResponse<ReviewDto>> {
  const response = await apiClient.get<PageResponse<ReviewDto>>(
    `/api/provider/reviews?page=${page}&size=${size}`,
  );
  return response.data;
}

export async function fetchProviderEarnings(params: {
  from?: string;
  to?: string;
  groupBy?: EarningsGroupBy;
}): Promise<ProviderEarningsResponse> {
  const query = new URLSearchParams();
  if (params.from) {
    query.set('from', params.from);
  }
  if (params.to) {
    query.set('to', params.to);
  }
  query.set('groupBy', params.groupBy ?? 'day');
  const response = await apiClient.get<ProviderEarningsResponse>(
    `/api/provider/earnings?${query.toString()}`,
  );
  return response.data;
}
