import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as authApi from '../lib/authApi';
import { useAuthStore } from '../store/authStore';
import { RegisterPage } from './RegisterPage';

describe('RegisterPage', () => {
  beforeEach(() => {
    useAuthStore.getState().clearSession();
    vi.restoreAllMocks();
  });

  it('registers a customer and stores session', async () => {
    const spy = vi.spyOn(authApi, 'registerCustomer').mockResolvedValue({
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
      <MemoryRouter initialEntries={['/register']}>
        <Routes>
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/" element={<div>Home</div>} />
        </Routes>
      </MemoryRouter>,
    );

    fireEvent.input(screen.getByLabelText('Full name'), {
      target: { value: 'Asha' },
    });
    fireEvent.input(screen.getByLabelText('Email'), {
      target: { value: 'asha@example.com' },
    });
    fireEvent.input(screen.getByLabelText('Phone'), {
      target: { value: '9876543210' },
    });
    fireEvent.input(screen.getByLabelText('Password'), {
      target: { value: 'Secret1234' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Register' }));

    await waitFor(() => {
      expect(screen.getByText('Home')).toBeInTheDocument();
    });
    expect(spy).toHaveBeenCalledWith({
      name: 'Asha',
      email: 'asha@example.com',
      phone: '9876543210',
      password: 'Secret1234',
    });
  });

  it('shows validation error on short password', async () => {
    render(
      <MemoryRouter initialEntries={['/register']}>
        <Routes>
          <Route path="/register" element={<RegisterPage />} />
        </Routes>
      </MemoryRouter>,
    );

    fireEvent.input(screen.getByLabelText('Full name'), {
      target: { value: 'Asha' },
    });
    fireEvent.input(screen.getByLabelText('Email'), {
      target: { value: 'asha@example.com' },
    });
    fireEvent.input(screen.getByLabelText('Phone'), {
      target: { value: '9876543210' },
    });
    fireEvent.input(screen.getByLabelText('Password'), {
      target: { value: 'short' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Register' }));

    expect(
      await screen.findByText('Password must be at least 8 characters'),
    ).toBeInTheDocument();
  });
});
