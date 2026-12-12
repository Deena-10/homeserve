import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as authApi from '../lib/authApi';
import { useAuthStore } from '../store/authStore';
import { LoginPage } from './LoginPage';

describe('LoginPage', () => {
  beforeEach(() => {
    useAuthStore.getState().clearSession();
    vi.restoreAllMocks();
  });

  it('signs in an admin and navigates home', async () => {
    vi.spyOn(authApi, 'login').mockResolvedValue({
      accessToken: 'access-admin',
      refreshToken: 'refresh-admin',
      tokenType: 'Bearer',
      expiresInSeconds: 900,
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

    render(
      <MemoryRouter initialEntries={['/login']}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/" element={<div>Admin Dashboard</div>} />
        </Routes>
      </MemoryRouter>,
    );

    fireEvent.input(screen.getByLabelText('Email'), {
      target: { value: 'admin@homeserve.local' },
    });
    fireEvent.input(screen.getByLabelText('Password'), {
      target: { value: 'AdminPass123!' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    await waitFor(() => {
      expect(screen.getByText('Admin Dashboard')).toBeInTheDocument();
    });
    expect(useAuthStore.getState().accessToken).toBe('access-admin');
  });

  it('rejects non-admin login on admin portal', async () => {
    vi.spyOn(authApi, 'login').mockResolvedValue({
      accessToken: 'access-cust',
      refreshToken: 'refresh-cust',
      tokenType: 'Bearer',
      expiresInSeconds: 900,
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

    render(
      <MemoryRouter initialEntries={['/login']}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
        </Routes>
      </MemoryRouter>,
    );

    fireEvent.input(screen.getByLabelText('Email'), {
      target: { value: 'asha@example.com' },
    });
    fireEvent.input(screen.getByLabelText('Password'), {
      target: { value: 'Secret1234' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(
      await screen.findByText('This account does not have ADMIN access.'),
    ).toBeInTheDocument();
    expect(useAuthStore.getState().accessToken).toBeNull();
  });
});
