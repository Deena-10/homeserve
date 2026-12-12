import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as catalogApi from '../lib/catalogApi';
import { useAuthStore } from '../store/authStore';
import { ServicesPage } from './ServicesPage';

function renderServicesPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <ServicesPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('ServicesPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useAuthStore.setState({
      accessToken: 'admin-token',
      refreshToken: 'admin-refresh',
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
  });

  it('validates negative price, creates a service, and deactivates a service', async () => {
    vi.spyOn(catalogApi, 'fetchAdminCategories').mockResolvedValue([
      {
        id: 'cat-1',
        name: 'Electrician',
        slug: 'electrician',
        description: null,
        iconUrl: null,
        active: true,
        createdAt: '2026-01-01T00:00:00Z',
      },
    ]);
    vi.spyOn(catalogApi, 'fetchAdminServices').mockResolvedValue({
      content: [
        {
          id: 'svc-1',
          categoryId: 'cat-1',
          categoryName: 'Electrician',
          categorySlug: 'electrician',
          name: 'Switch Replacement',
          description: 'Replace modular switch',
          pricingType: 'FIXED',
          basePrice: 199,
          unit: 'per switch',
          durationMinutes: 30,
          active: true,
          createdAt: '2026-01-01T00:00:00Z',
        },
      ],
      page: 0,
      size: 50,
      totalElements: 1,
      totalPages: 1,
    });
    const createSpy = vi.spyOn(catalogApi, 'createService').mockResolvedValue({
      id: 'svc-2',
      categoryId: 'cat-1',
      categoryName: 'Electrician',
      categorySlug: 'electrician',
      name: 'Inverter Setup',
      description: null,
      pricingType: 'FIXED',
      basePrice: 799,
      unit: 'per setup',
      durationMinutes: 60,
      active: true,
      createdAt: '2026-01-01T00:00:00Z',
    });
    const deactivateSpy = vi
      .spyOn(catalogApi, 'deactivateService')
      .mockResolvedValue();

    renderServicesPage();

    expect(await screen.findByText('Switch Replacement')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Add service' }));
    fireEvent.change(screen.getByLabelText('Service name'), {
      target: { value: 'Inverter Setup' },
    });
    fireEvent.change(screen.getByLabelText('Base price (INR)'), {
      target: { value: '-10' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save service' }));

    expect(
      await screen.findByText('Base price must be non-negative'),
    ).toBeInTheDocument();
    expect(createSpy).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText('Base price (INR)'), {
      target: { value: '799' },
    });
    fireEvent.change(screen.getByLabelText('Unit (optional)'), {
      target: { value: 'per setup' },
    });
    fireEvent.change(screen.getByLabelText('Duration minutes (optional)'), {
      target: { value: '60' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save service' }));

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledTimes(1);
    });
    expect(createSpy.mock.calls[0]?.[0]).toEqual({
      categoryId: 'cat-1',
      name: 'Inverter Setup',
      description: null,
      pricingType: 'FIXED',
      basePrice: 799,
      unit: 'per setup',
      durationMinutes: 60,
      active: true,
    });

    fireEvent.click(screen.getByRole('button', { name: 'Deactivate' }));
    await waitFor(() => {
      expect(deactivateSpy).toHaveBeenCalledWith('svc-1');
    });
  });
});
