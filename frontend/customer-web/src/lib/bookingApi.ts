import { apiClient } from './api';
import type { PageResponse } from '../types/catalog';
import type {
  BookingDetail,
  BookingImageDto,
  BookingStatus,
  BookingSummary,
  CreateBookingPayload,
  InvoiceDto,
  ReviewDto,
} from '../types/booking';

export async function createBooking(
  payload: CreateBookingPayload,
): Promise<BookingDetail> {
  const response = await apiClient.post<BookingDetail>(
    '/api/bookings',
    payload,
  );
  return response.data;
}

export async function fetchMyBookings(params: {
  statuses?: BookingStatus[];
  page?: number;
  size?: number;
}): Promise<PageResponse<BookingSummary>> {
  const query = new URLSearchParams();
  query.set('page', String(params.page ?? 0));
  query.set('size', String(params.size ?? 20));
  if (params.statuses && params.statuses.length > 0) {
    for (const s of params.statuses) {
      query.append('status', s);
    }
  }
  const response = await apiClient.get<PageResponse<BookingSummary>>(
    `/api/bookings/my?${query.toString()}`,
  );
  return response.data;
}

export async function fetchBookingDetail(id: string): Promise<BookingDetail> {
  const response = await apiClient.get<BookingDetail>(`/api/bookings/${id}`);
  return response.data;
}

export async function cancelBooking(
  id: string,
  reason: string,
): Promise<BookingDetail> {
  const response = await apiClient.post<BookingDetail>(
    `/api/bookings/${id}/cancel`,
    { reason },
  );
  return response.data;
}

export async function uploadBookingImage(
  bookingId: string,
  file: File,
): Promise<BookingImageDto> {
  const form = new FormData();
  form.append('file', file);
  const response = await apiClient.post<BookingImageDto>(
    `/api/bookings/${bookingId}/images`,
    form,
    { headers: { 'Content-Type': 'multipart/form-data' } },
  );
  return response.data;
}

export async function downloadBookingImage(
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

export async function deleteBookingImage(
  bookingId: string,
  imageId: string,
): Promise<void> {
  await apiClient.delete(`/api/bookings/${bookingId}/images/${imageId}`);
}

export async function fetchBookingInvoice(
  bookingId: string,
): Promise<InvoiceDto> {
  const response = await apiClient.get<InvoiceDto>(
    `/api/bookings/${bookingId}/invoice`,
  );
  return response.data;
}

export async function fetchBookingReview(
  bookingId: string,
): Promise<ReviewDto> {
  const response = await apiClient.get<ReviewDto>(
    `/api/bookings/${bookingId}/review`,
  );
  return response.data;
}

export async function submitBookingReview(
  bookingId: string,
  payload: { rating: number; comment?: string },
): Promise<ReviewDto> {
  const response = await apiClient.post<ReviewDto>(
    `/api/bookings/${bookingId}/review`,
    payload,
  );
  return response.data;
}
