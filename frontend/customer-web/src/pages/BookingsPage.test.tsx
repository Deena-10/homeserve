import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as bookingApi from '../lib/bookingApi';
import { useAuthStore } from '../store/authStore';
import { BookingsPage } from './BookingsPage';

describe('BookingsPage', () => {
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

  it('switches status tabs and renders bookings', async () => {
    const fetchSpy = vi.spyOn(bookingApi, 'fetchMyBookings').mockResolvedValue({
      content: [
        {
          id: 'bk-1',
          customerId: 'u-1',
          customerName: 'Asha',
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
          status: 'REQUESTED',
          createdAt: '2026-12-16T10:00:00Z',
          updatedAt: '2026-12-16T10:00:00Z',
        },
      ],
      page: 0,
      size: 10,
      totalElements: 1,
      totalPages: 1,
    });

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <BookingsPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(await screen.findByText('Split AC Checkup')).toBeInTheDocument();
    expect(fetchSpy).toHaveBeenCalledWith({
      statuses: ['REQUESTED', 'ACCEPTED'],
      page: 0,
      size: 10,
    });

    fireEvent.click(screen.getByRole('tab', { name: 'Completed' }));

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith({
        statuses: ['COMPLETED'],
        page: 0,
        size: 10,
      });
    });
  });
});
