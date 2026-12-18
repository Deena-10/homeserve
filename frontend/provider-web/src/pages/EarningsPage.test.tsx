import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as bookingApi from '../lib/bookingApi';
import { useAuthStore } from '../store/authStore';
import { EarningsPage } from './EarningsPage';

vi.mock('../lib/bookingApi', () => ({
  fetchProviderEarnings: vi.fn(),
}));

describe('EarningsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAuthStore.setState({
      accessToken: 'token',
      refreshToken: 'refresh',
      user: {
        id: 'prov-user-1',
        name: 'Karthik',
        email: 'karthik@example.com',
        phone: '9000000003',
        role: 'PROVIDER',
        status: 'ACTIVE',
        emailVerified: true,
        createdAt: '2026-12-01T00:00:00Z',
      },
    });
  });

  it('renders billed amount summary, chart series, and job invoice links', async () => {
    const fetchSpy = vi
      .mocked(bookingApi.fetchProviderEarnings)
      .mockResolvedValue({
        from: '2026-11-18T00:00:00Z',
        to: '2026-12-18T23:59:59Z',
        groupBy: 'day',
        billingLabel: 'Pay on service (billed amount before any commission)',
        totalBilledAmount: 1400,
        completedJobCount: 2,
        averagePerJob: 700,
        series: [{ period: '2026-12-18', billedAmount: 1400, jobCount: 2 }],
        jobs: [
          {
            bookingId: 'b-1',
            serviceName: 'Fan Install',
            customerName: 'Anu',
            scheduledStart: '2026-12-18T10:00:00Z',
            completedAt: '2026-12-18T12:00:00Z',
            billedAmount: 650,
            invoiceId: 'inv-1',
            invoiceNumber: 'HS-2026-000001',
          },
        ],
      });

    render(
      <QueryClientProvider
        client={
          new QueryClient({ defaultOptions: { queries: { retry: false } } })
        }
      >
        <MemoryRouter>
          <EarningsPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(await screen.findByText('INR 1400.00')).toBeInTheDocument();
    expect(screen.getByText('INR 700.00')).toBeInTheDocument();
    expect(screen.getByText('HS-2026-000001')).toBeInTheDocument();
    expect(
      screen.getByRole('region', { name: 'Earnings chart' }),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Group by/i), {
      target: { value: 'month' },
    });

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith(
        expect.objectContaining({ groupBy: 'month' }),
      );
    });
  });

  it('shows empty state when no completed jobs exist', async () => {
    vi.mocked(bookingApi.fetchProviderEarnings).mockResolvedValue({
      from: '2026-11-18T00:00:00Z',
      to: '2026-12-18T23:59:59Z',
      groupBy: 'day',
      billingLabel: 'Pay on service (billed amount before any commission)',
      totalBilledAmount: 0,
      completedJobCount: 0,
      averagePerJob: 0,
      series: [],
      jobs: [],
    });

    render(
      <QueryClientProvider
        client={
          new QueryClient({ defaultOptions: { queries: { retry: false } } })
        }
      >
        <MemoryRouter>
          <EarningsPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(
      await screen.findByText('No completed jobs in this date range.'),
    ).toBeInTheDocument();
  });
});
