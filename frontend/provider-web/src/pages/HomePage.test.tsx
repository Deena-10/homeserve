import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as api from '../lib/api';
import { useAuthStore } from '../store/authStore';
import { HomePage } from './HomePage';

describe('HomePage', () => {
  beforeEach(() => {
    useAuthStore.setState({
      accessToken: 'token-123',
      refreshToken: 'refresh-123',
      user: {
        id: 'p-1',
        name: 'Ravi',
        email: 'ravi@example.com',
        phone: '9876543211',
        role: 'PROVIDER',
        status: 'ACTIVE',
        emailVerified: false,
        createdAt: '2026-01-01T00:00:00Z',
      },
    });
  });

  it('renders provider portal heading, user info, and gateway health', async () => {
    vi.spyOn(api, 'fetchGatewayHealth').mockResolvedValue({ status: 'UP' });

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
      screen.getByRole('heading', { name: 'Provider Portal' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Ravi (ravi@example.com) - PROVIDER'),
    ).toBeInTheDocument();
    expect(await screen.findByText('Status: UP')).toBeInTheDocument();
  });
});
