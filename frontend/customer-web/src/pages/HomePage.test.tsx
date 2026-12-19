import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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

  afterEach(() => {
    cleanup();
  });

  it('renders hero, categories, how it works, trust section, and recent services', async () => {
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
      content: [
        {
          id: 'svc-1',
          categoryId: 'cat-1',
          categoryName: 'Electrician',
          categorySlug: 'electrician',
          name: 'Ceiling Fan Installation',
          description: 'Safe mount and speed check',
          pricingType: 'FIXED',
          basePrice: 349,
          unit: 'per fan',
          durationMinutes: 45,
          active: true,
          createdAt: '2026-01-01T00:00:00Z',
        },
      ],
      page: 0,
      size: 6,
      totalElements: 1,
      totalPages: 1,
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
      screen.getByRole('heading', {
        name: 'Home services, booked with confidence',
      }),
    ).toBeInTheDocument();
    expect(screen.getByText('How HomeServe Works')).toBeInTheDocument();
    expect(screen.getByText('Built for Peace of Mind')).toBeInTheDocument();
    expect(
      await screen.findByText('Wiring and fan repairs'),
    ).toBeInTheDocument();
    expect(
      await screen.findByText('Ceiling Fan Installation'),
    ).toBeInTheDocument();
    expect(
      await screen.findByText('No completed services yet'),
    ).toBeInTheDocument();
  });
});
