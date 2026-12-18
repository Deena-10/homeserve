import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as adminApi from '../lib/adminApi';
import { useAuthStore } from '../store/authStore';
import { BookingsPage } from './BookingsPage';

vi.mock('../lib/adminApi', () => ({
  fetchAdminBookings: vi.fn(),
  fetchAdminBookingDetail: vi.fn(),
  fetchEligibleProviders: vi.fn(),
  assignBookingProvider: vi.fn(),
  cancelAdminBooking: vi.fn(),
}));

describe('BookingsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAuthStore.setState({
      accessToken: 'token',
      refreshToken: 'refresh',
      user: {
        id: 'admin-1',
        name: 'Admin',
        email: 'admin@homeserve.local',
        phone: '9000000000',
        role: 'ADMIN',
        status: 'ACTIVE',
        emailVerified: true,
        createdAt: '2026-01-01T00:00:00Z',
      },
    });
  });

  it('lists bookings, opens detail, and assigns eligible provider', async () => {
    vi.mocked(adminApi.fetchAdminBookings).mockResolvedValue({
      content: [
        {
          id: 'book-1',
          customerId: 'cust-1',
          customerName: 'Anu Priya',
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
          status: 'REQUESTED',
          createdAt: '2026-12-18T10:00:00Z',
          updatedAt: '2026-12-18T10:00:00Z',
        },
      ],
      page: 0,
      size: 10,
      totalElements: 1,
      totalPages: 1,
    });

    vi.mocked(adminApi.fetchAdminBookingDetail).mockResolvedValue({
      id: 'book-1',
      customerId: 'cust-1',
      customerName: 'Anu Priya',
      customerPhone: '9000000001',
      providerId: null,
      providerUserId: null,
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
        line1: '12 MG Road',
        line2: null,
        city: 'Coimbatore',
        state: 'Tamil Nadu',
        pincode: '641001',
      },
      problemDescription: 'Fan noisy',
      status: 'REQUESTED',
      cancelReason: null,
      images: [],
      history: [
        {
          id: 'h-1',
          fromStatus: null,
          toStatus: 'REQUESTED',
          changedBy: 'cust-1',
          note: 'Booking created',
          changedAt: '2026-12-18T10:00:00Z',
        },
      ],
      invoice: null,
      review: null,
      createdAt: '2026-12-18T10:00:00Z',
      updatedAt: '2026-12-18T10:00:00Z',
    });

    vi.mocked(adminApi.fetchEligibleProviders).mockResolvedValue({
      content: [
        {
          id: 'prov-1',
          displayName: 'Karthik Electricals',
          city: 'Coimbatore',
          experienceYears: 5,
          verificationStatus: 'APPROVED',
          resubmitted: false,
          online: true,
          ratingAvg: 4.8,
          ratingCount: 4,
          services: [],
          createdAt: '2026-12-01T00:00:00Z',
          updatedAt: '2026-12-01T00:00:00Z',
        },
      ],
      page: 0,
      size: 100,
      totalElements: 1,
      totalPages: 1,
    });

    const assignSpy = vi
      .mocked(adminApi.assignBookingProvider)
      .mockResolvedValue({} as never);

    render(
      <QueryClientProvider
        client={
          new QueryClient({ defaultOptions: { queries: { retry: false } } })
        }
      >
        <MemoryRouter>
          <BookingsPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(await screen.findByText('Fan Install')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Manage' }));

    expect(await screen.findByText('Assign Provider')).toBeInTheDocument();
    const select = await screen.findByLabelText(/Eligible APPROVED providers/i);
    fireEvent.change(select, { target: { value: 'prov-1' } });
    fireEvent.change(screen.getByPlaceholderText(/Reason for assigning/i), {
      target: { value: 'Urgent dispatch' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save Assignment' }));

    await waitFor(() => {
      expect(assignSpy).toHaveBeenCalledWith('book-1', {
        providerId: 'prov-1',
        reason: 'Urgent dispatch',
      });
    });
  });
});
