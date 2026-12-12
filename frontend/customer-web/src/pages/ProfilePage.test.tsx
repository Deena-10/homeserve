import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as userApi from '../lib/userApi';
import { useAuthStore } from '../store/authStore';
import { ProfilePage } from './ProfilePage';

function renderProfilePage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <ProfilePage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('ProfilePage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useAuthStore.setState({
      accessToken: 'token',
      refreshToken: 'refresh',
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

  it('loads profile and validates phone format before saving', async () => {
    vi.spyOn(userApi, 'fetchMyProfile').mockResolvedValue({
      id: 'u-1',
      name: 'Asha',
      email: 'asha@example.com',
      phone: '9876543210',
      photoUrl: null,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    });
    const updateSpy = vi.spyOn(userApi, 'updateMyProfile').mockResolvedValue({
      id: 'u-1',
      name: 'Asha Devi',
      email: 'asha@example.com',
      phone: '9876543211',
      photoUrl: null,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:01:00Z',
    });

    renderProfilePage();

    const nameInput = await screen.findByLabelText('Full name');
    const phoneInput = screen.getByLabelText('Phone number');

    fireEvent.change(phoneInput, { target: { value: '12345' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save profile' }));

    expect(
      await screen.findByText('Enter a valid 10-digit Indian mobile number'),
    ).toBeInTheDocument();
    expect(updateSpy).not.toHaveBeenCalled();

    fireEvent.change(nameInput, { target: { value: 'Asha Devi' } });
    fireEvent.change(phoneInput, { target: { value: '9876543211' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save profile' }));

    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledTimes(1);
    });
    expect(updateSpy.mock.calls[0]?.[0]).toEqual({
      name: 'Asha Devi',
      phone: '9876543211',
      photoUrl: null,
    });
    expect(await screen.findByText('Profile saved.')).toBeInTheDocument();
  });
});
