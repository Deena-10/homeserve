import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as api from '../lib/api';
import * as bookingApi from '../lib/bookingApi';
import * as catalogApi from '../lib/catalogApi';
import { useAuthStore } from '../store/authStore';
import { HomePage } from './HomePage';

describe('HomePage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useAuthStore.setState({
      accessToken: 'token-123',
      refreshToken: 'refresh-123',
      user: {
        id: 'u-1',
        name: 'Asha',
        email: 'asha@example.com',
        phone: '9876543210',
        role: 'CUSTOMER',
        status: 'ACTIVE',
        emailVerified: false,
        createdAt: '2026-01-01T00:00:00Z',
      },
    });
  });

  it('renders customer portal heading, categories, user info, and gateway health', async () => {
    vi.spyOn(api, 'fetchGatewayHealth').mockResolvedValue({ status: 'UP' });
    vi.spyOn(catalogApi, 'fetchPublicCategories').mockResolvedValue([
      {
        id: 'cat-1',
        name: 'Electrician',
        slug: 'electrician',
        description: 'Wiring and fan repairs',
        iconUrl: null,
        active: true,
        createdAt: '2026-01-01T00:00:00Z',
      },
    ]);
    vi.spyOn(catalogApi, 'fetchPublicServices').mockResolvedValue({
      content: [],
      page: 0,
      size: 6,
      totalElements: 0,
      totalPages: 0,
    });
    vi.spyOn(bookingApi, 'fetchMyBookings').mockResolvedValue({
      content: [],
      page: 0,
      size: 3,
      totalElements: 0,
      totalPages: 0,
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
      screen.getByRole('heading', { name: 'Customer Portal' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Asha (asha@example.com) - CUSTOMER'),
    ).toBeInTheDocument();
    expect(await screen.findByText('Electrician')).toBeInTheDocument();
    expect(await screen.findByText('Status: UP')).toBeInTheDocument();
  });
});
