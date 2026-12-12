import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as catalogApi from '../lib/catalogApi';
import { ServiceDetailPage } from './ServiceDetailPage';

describe('ServiceDetailPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('displays service detail metadata', async () => {
    vi.spyOn(catalogApi, 'fetchPublicService').mockResolvedValue({
      id: 'svc-1',
      categoryId: 'cat-1',
      categoryName: 'AC Repair',
      categorySlug: 'ac-repair',
      name: '[Sample] Split AC Foam Jet Service',
      description: 'Deep wash and cooling check.',
      pricingType: 'FIXED',
      basePrice: 599,
      unit: 'per unit',
      durationMinutes: 60,
      active: true,
      createdAt: '2026-01-01T00:00:00Z',
    });

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/services/svc-1']}>
          <Routes>
            <Route path="/services/:id" element={<ServiceDetailPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(
      await screen.findByRole('heading', {
        name: '[Sample] Split AC Foam Jet Service',
      }),
    ).toBeInTheDocument();
    expect(screen.getByText('AC Repair')).toBeInTheDocument();
    expect(screen.getByText('INR 599.00 / per unit')).toBeInTheDocument();
    expect(screen.getByText('60 minutes')).toBeInTheDocument();
  });
});
