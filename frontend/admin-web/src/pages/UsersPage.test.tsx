import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as adminApi from '../lib/adminApi';
import { useAuthStore } from '../store/authStore';
import { UsersPage } from './UsersPage';

vi.mock('../lib/adminApi', () => ({
  fetchAdminUsers: vi.fn(),
  updateAdminUserStatus: vi.fn(),
}));

describe('UsersPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAuthStore.setState({
      accessToken: 'token',
      refreshToken: 'refresh',
      user: {
        id: 'admin-1',
        name: 'Admin User',
        email: 'admin@homeserve.local',
        phone: '9000000000',
        role: 'ADMIN',
        status: 'ACTIVE',
        emailVerified: true,
        createdAt: '2026-01-01T00:00:00Z',
      },
    });
  });

  it('protects admin accounts and confirms blocking a customer with reason', async () => {
    vi.mocked(adminApi.fetchAdminUsers).mockResolvedValue({
      content: [
        {
          id: 'admin-1',
          name: 'Admin User',
          email: 'admin@homeserve.local',
          phone: '9000000000',
          role: 'ADMIN',
          status: 'ACTIVE',
          statusReason: null,
          emailVerified: true,
          createdAt: '2026-12-01T00:00:00Z',
        },
        {
          id: 'cust-1',
          name: 'Ravi',
          email: 'ravi@example.com',
          phone: '9000000001',
          role: 'CUSTOMER',
          status: 'ACTIVE',
          statusReason: null,
          emailVerified: false,
          createdAt: '2026-12-02T00:00:00Z',
        },
      ],
      page: 0,
      size: 15,
      totalElements: 2,
      totalPages: 1,
    });
    const statusSpy = vi
      .mocked(adminApi.updateAdminUserStatus)
      .mockResolvedValue({
        id: 'cust-1',
        name: 'Ravi',
        email: 'ravi@example.com',
        phone: '9000000001',
        role: 'CUSTOMER',
        status: 'BLOCKED',
        statusReason: 'Repeated spam',
        emailVerified: false,
        createdAt: '2026-12-02T00:00:00Z',
      });

    render(
      <QueryClientProvider
        client={
          new QueryClient({ defaultOptions: { queries: { retry: false } } })
        }
      >
        <MemoryRouter>
          <UsersPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(await screen.findByText('ravi@example.com')).toBeInTheDocument();
    expect(screen.getByText('Protected')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Block' }));
    expect(await screen.findByText(/Confirm Block: Ravi/i)).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText(/Reason for blocking/i), {
      target: { value: 'Repeated spam' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));

    await waitFor(() => {
      expect(statusSpy).toHaveBeenCalledWith('cust-1', {
        status: 'BLOCKED',
        reason: 'Repeated spam',
      });
    });
  });
});
