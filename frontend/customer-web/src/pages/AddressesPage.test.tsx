import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as userApi from '../lib/userApi';
import { useAuthStore } from '../store/authStore';
import { AddressesPage } from './AddressesPage';

function renderAddressesPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <AddressesPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('AddressesPage', () => {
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

  it('shows empty state, validates pincode, and creates an address', async () => {
    vi.spyOn(userApi, 'fetchMyAddresses')
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        {
          id: 'addr-1',
          userId: 'u-1',
          label: 'Home',
          line1: '12 Anna Salai',
          line2: null,
          city: 'Chennai',
          state: 'Tamil Nadu',
          pincode: '600002',
          latitude: null,
          longitude: null,
          isDefault: true,
          createdAt: '2026-01-01T00:00:00Z',
        },
      ]);
    const createSpy = vi.spyOn(userApi, 'createAddress').mockResolvedValue({
      id: 'addr-1',
      userId: 'u-1',
      label: 'Home',
      line1: '12 Anna Salai',
      line2: null,
      city: 'Chennai',
      state: 'Tamil Nadu',
      pincode: '600002',
      latitude: null,
      longitude: null,
      isDefault: true,
      createdAt: '2026-01-01T00:00:00Z',
    });

    renderAddressesPage();

    expect(
      await screen.findByText(
        'No saved addresses yet. Add your first service address.',
      ),
    ).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('button', { name: 'Add address' })[0]);
    fireEvent.change(screen.getByLabelText('Label'), {
      target: { value: 'Home' },
    });
    fireEvent.change(screen.getByLabelText('Address line 1'), {
      target: { value: '12 Anna Salai' },
    });
    fireEvent.change(screen.getByLabelText('City'), {
      target: { value: 'Chennai' },
    });
    fireEvent.change(screen.getByLabelText('State'), {
      target: { value: 'Tamil Nadu' },
    });
    fireEvent.change(screen.getByLabelText('Pincode'), {
      target: { value: '12345' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save address' }));

    expect(
      await screen.findByText('Pincode must be exactly 6 digits'),
    ).toBeInTheDocument();
    expect(createSpy).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText('Pincode'), {
      target: { value: '600002' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save address' }));

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledTimes(1);
    });
    expect(await screen.findByText('Default')).toBeInTheDocument();
    expect(screen.getByText('12 Anna Salai')).toBeInTheDocument();
  });

  it('deletes an address from the list', async () => {
    vi.spyOn(userApi, 'fetchMyAddresses')
      .mockResolvedValueOnce([
        {
          id: 'addr-1',
          userId: 'u-1',
          label: 'Home',
          line1: '12 Anna Salai',
          line2: null,
          city: 'Chennai',
          state: 'Tamil Nadu',
          pincode: '600002',
          latitude: null,
          longitude: null,
          isDefault: true,
          createdAt: '2026-01-01T00:00:00Z',
        },
      ])
      .mockResolvedValueOnce([]);
    const deleteSpy = vi.spyOn(userApi, 'deleteAddress').mockResolvedValue();

    renderAddressesPage();

    expect(
      await screen.findByRole('heading', { name: 'Home' }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    fireEvent.click(
      await screen.findByRole('button', { name: 'Confirm delete' }),
    );

    await waitFor(() => {
      expect(deleteSpy).toHaveBeenCalledWith('addr-1');
    });
  });
});
