import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as authApi from '../lib/authApi';
import { useAuthStore } from '../store/authStore';
import { LoginPage } from './LoginPage';

describe('LoginPage', () => {
  afterEach(() => {
    cleanup();
  });

  beforeEach(() => {
    useAuthStore.getState().clearSession();
    vi.restoreAllMocks();
  });

  it('signs in a customer and navigates home', async () => {
    vi.spyOn(authApi, 'login').mockResolvedValue({
      accessToken: 'access-123',
      refreshToken: 'refresh-123',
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
          <Route path="/" element={<div>Dashboard</div>} />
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

    await waitFor(() => {
      expect(screen.getByText('Dashboard')).toBeInTheDocument();
    });
    expect(useAuthStore.getState().accessToken).toBe('access-123');
  });

  it('rejects non-customer login on customer portal', async () => {
    vi.spyOn(authApi, 'login').mockResolvedValue({
      accessToken: 'access-123',
      refreshToken: 'refresh-123',
      tokenType: 'Bearer',
      expiresInSeconds: 900,
      user: {
        id: 'u-2',
        name: 'Ravi',
        email: 'ravi@example.com',
        phone: '9876543211',
        role: 'PROVIDER',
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
      target: { value: 'ravi@example.com' },
    });
    fireEvent.input(screen.getByLabelText('Password'), {
      target: { value: 'Secret1234' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(
      await screen.findByText('This account does not have CUSTOMER access.'),
    ).toBeInTheDocument();
    expect(useAuthStore.getState().accessToken).toBeNull();
  });

  it('toggles password visibility between masked and plain text', () => {
    render(
      <MemoryRouter initialEntries={['/login']}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
        </Routes>
      </MemoryRouter>,
    );

    const pwd = screen.getByLabelText('Password');
    expect(pwd).toHaveAttribute('type', 'password');
    fireEvent.click(screen.getByRole('button', { name: 'Show password' }));
    expect(pwd).toHaveAttribute('type', 'text');
    fireEvent.click(screen.getByRole('button', { name: 'Hide password' }));
    expect(pwd).toHaveAttribute('type', 'password');
  });
});
