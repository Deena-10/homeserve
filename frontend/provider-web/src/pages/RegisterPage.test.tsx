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

  it('registers a provider and stores session', async () => {
    const spy = vi.spyOn(authApi, 'registerProvider').mockResolvedValue({
      accessToken: 'access-123',
      refreshToken: 'refresh-123',
      tokenType: 'Bearer',
      expiresInSeconds: 900,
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

    render(
      <MemoryRouter initialEntries={['/register']}>
        <Routes>
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/" element={<div>Home</div>} />
        </Routes>
      </MemoryRouter>,
    );

    fireEvent.input(screen.getByLabelText('Full name'), {
      target: { value: 'Ravi' },
    });
    fireEvent.input(screen.getByLabelText('Email'), {
      target: { value: 'ravi@example.com' },
    });
    fireEvent.input(screen.getByLabelText('Phone'), {
      target: { value: '9876543211' },
    });
    fireEvent.input(screen.getByLabelText('Password'), {
      target: { value: 'Secret1234' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Register' }));

    await waitFor(() => {
      expect(screen.getByText('Home')).toBeInTheDocument();
    });
    expect(spy).toHaveBeenCalledWith({
      name: 'Ravi',
      email: 'ravi@example.com',
      phone: '9876543211',
      password: 'Secret1234',
    });
  });
});
