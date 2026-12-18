import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as adminApi from '../lib/adminApi';
import * as api from '../lib/api';
import { useAuthStore } from '../store/authStore';
import { HomePage } from './HomePage';

vi.mock('../lib/adminApi', () => ({
  fetchAdminAuthStats: vi.fn(),
  fetchAdminProviderStats: vi.fn(),
  fetchAdminBookingStats: vi.fn(),
}));

describe('HomePage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAuthStore.setState({
      accessToken: 'token-123',
      refreshToken: 'refresh-123',
      user: {
        id: 'a-1',
        name: 'System Admin',
        email: 'admin@homeserve.local',
        phone: '9000000000',
        role: 'ADMIN',
        status: 'ACTIVE',
        emailVerified: true,
        createdAt: '2026-01-01T00:00:00Z',
      },
    });
  });

  it('renders admin dashboard stats, charts, and gateway health', async () => {
    vi.spyOn(api, 'fetchGatewayHealth').mockResolvedValue({ status: 'UP' });
    vi.mocked(adminApi.fetchAdminAuthStats).mockResolvedValue({
      totalUsers: 12,
      byRole: { CUSTOMER: 8, PROVIDER: 3, ADMIN: 1 },
      byStatus: { ACTIVE: 11, BLOCKED: 1 },
    });
    vi.mocked(adminApi.fetchAdminProviderStats).mockResolvedValue({
      totalProviders: 3,
      byVerificationStatus: {
        PENDING: 1,
        APPROVED: 2,
        REJECTED: 0,
        SUSPENDED: 0,
      },
      onlineCount: 2,
    });
    vi.mocked(adminApi.fetchAdminBookingStats).mockResolvedValue({
      from: '2026-11-18T00:00:00Z',
      to: '2026-12-18T23:59:59Z',
      totalBookings: 5,
      completedCount: 3,
      cancelledCount: 1,
      cancellationRate: 20,
      totalRevenue: 1900,
      countsByStatus: {
        REQUESTED: 1,
        ACCEPTED: 0,
        PROVIDER_ON_THE_WAY: 0,
        IN_PROGRESS: 0,
        COMPLETED: 3,
        CANCELLED: 1,
        EXPIRED: 0,
      },
      topServices: [
        {
          serviceId: 'svc-1',
          serviceName: 'Fan Install',
          categoryName: 'Electrical',
          completedCount: 3,
          revenue: 1900,
        },
      ],
      bookingsPerDay: [
        {
          date: '2026-12-18',
          totalCount: 5,
          completedCount: 3,
          cancelledCount: 1,
        },
      ],
    });

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <HomePage />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(
      screen.getByRole('heading', { name: 'Admin Portal' }),
    ).toBeInTheDocument();
    expect(await screen.findByText(/Status: UP/)).toBeInTheDocument();
    expect(await screen.findByText('INR 1900.00')).toBeInTheDocument();
    expect(screen.getByText('Fan Install')).toBeInTheDocument();
    expect(screen.getByText(/Active: 11 \| Blocked: 1/)).toBeInTheDocument();
    expect(screen.getByText(/Pending: 1 \| Online: 2/)).toBeInTheDocument();
  });
});
