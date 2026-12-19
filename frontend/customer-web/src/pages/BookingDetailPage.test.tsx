import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as bookingApi from '../lib/bookingApi';
import { useAuthStore } from '../store/authStore';
import { BookingDetailPage } from './BookingDetailPage';

describe('BookingDetailPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useAuthStore.setState({
      accessToken: 'token',
      refreshToken: 'refresh',
      user: {
        id: 'u-1',
        name: 'Asha',
        email: 'asha@example.com',
        phone: '9000000001',
        role: 'CUSTOMER',
        status: 'ACTIVE',
        emailVerified: false,
        createdAt: '2026-01-01T00:00:00Z',
      },
    });
  });

  afterEach(() => {
    cleanup();
  });

  it('shows OTP, status timeline, and submits cancel reason', async () => {
    vi.spyOn(bookingApi, 'fetchBookingDetail').mockResolvedValue({
      id: 'bk-1',
      customerId: 'u-1',
      customerName: 'Asha',
      customerPhone: '9000000001',
      providerId: null,
      providerName: null,
      serviceId: 'svc-1',
      serviceName: 'Split AC Checkup',
      categoryName: 'AC Repair',
      priceType: 'FIXED',
      estimatedPrice: 599,
      finalPrice: null,
      scheduledStart: '2026-12-20T10:00:00Z',
      scheduledEnd: '2026-12-20T11:00:00Z',
      city: 'Coimbatore',
      addressSnapshot: {
        id: 'addr-1',
        label: 'Home',
        line1: '12 RS Puram',
        line2: null,
        city: 'Coimbatore',
        state: 'Tamil Nadu',
        pincode: '641002',
        latitude: null,
        longitude: null,
      },
      problemDescription: 'Split AC making noise',
      status: 'REQUESTED',
      cancelReason: null,
      completionOtp: '482910',
      images: [],
      history: [
        {
          id: 'h-1',
          fromStatus: null,
          toStatus: 'REQUESTED',
          changedBy: 'u-1',
          note: 'Booking created',
          changedAt: '2026-12-16T10:00:00Z',
        },
      ],
      createdAt: '2026-12-16T10:00:00Z',
      updatedAt: '2026-12-16T10:00:00Z',
    });

    const cancelSpy = vi.spyOn(bookingApi, 'cancelBooking').mockResolvedValue({
      id: 'bk-1',
      customerId: 'u-1',
      customerName: 'Asha',
      customerPhone: '9000000001',
      providerId: null,
      providerName: null,
      serviceId: 'svc-1',
      serviceName: 'Split AC Checkup',
      categoryName: 'AC Repair',
      priceType: 'FIXED',
      estimatedPrice: 599,
      finalPrice: null,
      scheduledStart: '2026-12-20T10:00:00Z',
      scheduledEnd: '2026-12-20T11:00:00Z',
      city: 'Coimbatore',
      addressSnapshot: {
        id: 'addr-1',
        label: 'Home',
        line1: '12 RS Puram',
        line2: null,
        city: 'Coimbatore',
        state: 'Tamil Nadu',
        pincode: '641002',
        latitude: null,
        longitude: null,
      },
      problemDescription: 'Split AC making noise',
      status: 'CANCELLED',
      cancelReason: 'Travel plans changed',
      completionOtp: null,
      images: [],
      history: [
        {
          id: 'h-1',
          fromStatus: null,
          toStatus: 'REQUESTED',
          changedBy: 'u-1',
          note: 'Booking created',
          changedAt: '2026-12-16T10:00:00Z',
        },
        {
          id: 'h-2',
          fromStatus: 'REQUESTED',
          toStatus: 'CANCELLED',
          changedBy: 'u-1',
          note: 'Travel plans changed',
          changedAt: '2026-12-16T10:05:00Z',
        },
      ],
      createdAt: '2026-12-16T10:00:00Z',
      updatedAt: '2026-12-16T10:05:00Z',
    });

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/bookings/bk-1']}>
          <Routes>
            <Route path="/bookings/:id" element={<BookingDetailPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(await screen.findByText('482910')).toBeInTheDocument();
    expect(screen.getByText('Booking created')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Reason for cancellation'), {
      target: { value: 'Travel plans changed' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Cancel booking' }));
    fireEvent.click(
      await screen.findByRole('button', { name: 'Confirm cancellation' }),
    );

    await waitFor(() => {
      expect(cancelSpy).toHaveBeenCalledWith('bk-1', 'Travel plans changed');
    });
    expect(screen.queryByText(/bk-1/)).not.toBeInTheDocument();
    expect(await screen.findByText('Booking cancelled.')).toBeInTheDocument();
  });

  it('allows customer to rate a completed booking once and displays saved review', async () => {
    vi.spyOn(bookingApi, 'fetchBookingDetail').mockResolvedValue({
      id: 'bk-done',
      customerId: 'u-1',
      customerName: 'Asha',
      customerPhone: '9000000001',
      providerId: 'prov-1',
      providerName: 'Karthik Home Care',
      serviceId: 'svc-1',
      serviceName: 'Split AC Checkup',
      categoryName: 'AC Repair',
      priceType: 'FIXED',
      estimatedPrice: 599,
      finalPrice: 599,
      scheduledStart: '2026-12-10T10:00:00Z',
      scheduledEnd: '2026-12-10T11:00:00Z',
      city: 'Coimbatore',
      addressSnapshot: {
        id: 'addr-1',
        label: 'Home',
        line1: '12 RS Puram',
        line2: null,
        city: 'Coimbatore',
        state: 'Tamil Nadu',
        pincode: '641002',
        latitude: null,
        longitude: null,
      },
      problemDescription: 'Split AC checkup',
      status: 'COMPLETED',
      cancelReason: null,
      completionOtp: null,
      images: [],
      history: [],
      createdAt: '2026-12-09T10:00:00Z',
      updatedAt: '2026-12-10T11:00:00Z',
    });
    vi.spyOn(bookingApi, 'fetchBookingReview').mockRejectedValue(
      new Error('404'),
    );
    const submitSpy = vi
      .spyOn(bookingApi, 'submitBookingReview')
      .mockResolvedValue({
        id: 'rev-1',
        bookingId: 'bk-done',
        customerId: 'u-1',
        customerName: 'Asha',
        providerId: 'prov-1',
        serviceName: 'Split AC Checkup',
        rating: 5,
        comment: 'Great service!',
        createdAt: '2026-12-10T12:00:00Z',
      });

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/bookings/bk-done']}>
          <Routes>
            <Route path="/bookings/:id" element={<BookingDetailPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(
      await screen.findByRole('heading', { name: 'Rate this service' }),
    ).toBeInTheDocument();

    fireEvent.change(await screen.findByLabelText('Comment (optional)'), {
      target: { value: 'Great service!' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Submit review' }));

    await waitFor(() => {
      expect(submitSpy).toHaveBeenCalledWith('bk-done', {
        rating: 5,
        comment: 'Great service!',
      });
    });
    expect(await screen.findByText('Rating: 5 / 5')).toBeInTheDocument();
  });

  it('allows deleting a problem photo while booking is REQUESTED', async () => {
    vi.spyOn(bookingApi, 'fetchBookingDetail').mockResolvedValue({
      id: 'bk-photo',
      customerId: 'u-1',
      customerName: 'Asha',
      customerPhone: '9000000001',
      providerId: null,
      providerName: null,
      serviceId: 'svc-1',
      serviceName: 'Fan Install',
      categoryName: 'Electrical',
      priceType: 'FIXED',
      estimatedPrice: 500,
      finalPrice: null,
      scheduledStart: '2026-12-20T10:00:00Z',
      scheduledEnd: '2026-12-20T11:00:00Z',
      city: 'Coimbatore',
      addressSnapshot: {
        id: 'addr-1',
        label: 'Home',
        line1: '12 RS Puram',
        line2: null,
        city: 'Coimbatore',
        state: 'Tamil Nadu',
        pincode: '641002',
        latitude: null,
        longitude: null,
      },
      problemDescription: 'Fan loose',
      status: 'REQUESTED',
      cancelReason: null,
      completionOtp: '123456',
      images: [
        {
          id: 'img-1',
          bookingId: 'bk-photo',
          originalName: 'fan.png',
          contentType: 'image/png',
          sizeBytes: 2048,
          uploadedBy: 'u-1',
          createdAt: '2026-12-16T10:00:00Z',
        },
      ],
      history: [],
      createdAt: '2026-12-16T10:00:00Z',
      updatedAt: '2026-12-16T10:00:00Z',
    });

    const deleteSpy = vi
      .mocked(vi.spyOn(bookingApi, 'deleteBookingImage'))
      .mockResolvedValue();

    render(
      <QueryClientProvider
        client={
          new QueryClient({ defaultOptions: { queries: { retry: false } } })
        }
      >
        <MemoryRouter initialEntries={['/bookings/bk-photo']}>
          <Routes>
            <Route path="/bookings/:id" element={<BookingDetailPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(await screen.findByText(/fan\.png/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    fireEvent.click(
      await screen.findByRole('button', { name: 'Confirm delete' }),
    );

    await waitFor(() => {
      expect(deleteSpy).toHaveBeenCalledWith('bk-photo', 'img-1');
    });
  });
});
