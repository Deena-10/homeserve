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
import { JobHistoryPage } from './JobHistoryPage';
import { RecentCustomersPage } from './RecentCustomersPage';

describe('JobHistoryPage and RecentCustomersPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useAuthStore.setState({
      accessToken: 'token',
      refreshToken: 'refresh',
      user: {
        id: 'p-1',
        name: 'Karthik',
        email: 'karthik@example.com',
        phone: '9000000003',
        role: 'PROVIDER',
        status: 'ACTIVE',
        emailVerified: false,
        createdAt: '2026-01-01T00:00:00Z',
      },
    });
  });

  afterEach(() => {
    cleanup();
  });

  it('filters job history between completed and cancelled', async () => {
    const spy = vi
      .spyOn(bookingApi, 'fetchProviderBookings')
      .mockResolvedValue({
        content: [
          {
            id: 'bk-1',
            customerId: 'c-1',
            customerName: 'Asha Nair',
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
            status: 'COMPLETED',
            createdAt: '2026-12-09T10:00:00Z',
            updatedAt: '2026-12-10T11:00:00Z',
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
          <JobHistoryPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(await screen.findByText('Split AC Checkup')).toBeInTheDocument();
    expect(spy).toHaveBeenCalledWith({
      statuses: ['COMPLETED', 'CANCELLED'],
      page: 0,
      size: 10,
    });

    fireEvent.change(screen.getByLabelText('Filter job history'), {
      target: { value: 'CANCELLED' },
    });

    await waitFor(() => {
      expect(spy).toHaveBeenCalledWith({
        statuses: ['CANCELLED'],
        page: 0,
        size: 10,
      });
    });
  });

  it('renders recent customers with name, city, and last service date', async () => {
    vi.spyOn(bookingApi, 'fetchRecentCustomers').mockResolvedValue({
      content: [
        {
          customerId: 'c-1',
          customerName: 'Asha Nair',
          city: 'Coimbatore',
          lastServiceDate: '2026-12-10T11:00:00Z',
          completedJobsCount: 2,
        },
      ],
      page: 0,
      size: 20,
      totalElements: 1,
      totalPages: 1,
    });

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <RecentCustomersPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(await screen.findByText('Asha Nair')).toBeInTheDocument();
    expect(screen.getByText('Coimbatore')).toBeInTheDocument();
    expect(screen.getByText('2')).toBeInTheDocument();
  });
});
