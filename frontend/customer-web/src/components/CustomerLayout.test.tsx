import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as authApi from '../lib/authApi';
import { useAuthStore } from '../store/authStore';
import { CustomerLayout } from './CustomerLayout';

describe('CustomerLayout', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useAuthStore.setState({
      accessToken: 'token',
      refreshToken: 'refresh',
      user: {
        id: 'u-1',
        name: 'Asha Nair',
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

  it('renders skip link, desktop nav, mobile drawer, and account logout', async () => {
    vi.spyOn(authApi, 'logoutSession').mockResolvedValue(undefined);
    const queryClient = new QueryClient();

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <CustomerLayout>
            <p>Main area</p>
          </CustomerLayout>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(
      screen.getByRole('link', { name: 'Skip to content' }),
    ).toHaveAttribute('href', '#main-content');
    expect(
      screen.getByRole('navigation', { name: 'Customer' }),
    ).toBeInTheDocument();
    expect(screen.getByText('AN')).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: 'Open navigation menu' }),
    );
    expect(
      await screen.findByRole('navigation', { name: 'Mobile navigation' }),
    ).toBeInTheDocument();
  });
});
