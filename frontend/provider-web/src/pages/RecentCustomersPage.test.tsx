import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as bookingApi from '../lib/bookingApi';
import { useAuthStore } from '../store/authStore';
import { RecentCustomersPage } from './RecentCustomersPage';

describe('RecentCustomersPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useAuthStore.setState({
      accessToken: 'token',
      refreshToken: 'refresh',
      user: {
        id: 'p-1',
        name: 'Karthik Rao',
        email: 'provider1@example.com',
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

  it('renders recent customers list and empty state', async () => {
    vi.spyOn(bookingApi, 'fetchRecentCustomers').mockResolvedValueOnce({
      content: [
        {
          customerId: 'c-1',
          customerName: 'Asha Nair',
          city: 'Coimbatore',
          lastServiceDate: '2026-12-17T10:00:00Z',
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
  });

  it('shows empty state when no customers served yet', async () => {
    vi.spyOn(bookingApi, 'fetchRecentCustomers').mockResolvedValueOnce({
      content: [],
      page: 0,
      size: 20,
      totalElements: 0,
      totalPages: 0,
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

    expect(
      await screen.findByText('No completed jobs yet.'),
    ).toBeInTheDocument();
  });
});
