import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as catalogApi from '../lib/catalogApi';
import * as providerApi from '../lib/providerApi';
import { ServiceDetailPage } from './ServiceDetailPage';

describe('ServiceDetailPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('displays service detail metadata and approved providers', async () => {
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

    vi.spyOn(providerApi, 'fetchApprovedProviders').mockResolvedValue({
      content: [
        {
          id: 'prov-1',
          displayName: 'CoolAir Experts',
          bio: 'AC repair specialist',
          experienceYears: 7,
          city: 'Chennai',
          serviceRadiusKm: 12,
          ratingAvg: 4.8,
          ratingCount: 15,
          online: true,
          services: [
            {
              serviceId: 'svc-1',
              serviceName: '[Sample] Split AC Foam Jet Service',
              categoryName: 'AC Repair',
              customPrice: 549,
            },
          ],
        },
      ],
      page: 0,
      size: 20,
      totalElements: 1,
      totalPages: 1,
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

    expect(await screen.findByText('CoolAir Experts')).toBeInTheDocument();
    expect(screen.getByText('Online')).toBeInTheDocument();
    expect(
      screen.getByText('[Sample] Split AC Foam Jet Service (AC Repair)'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('[Sample] Split AC Foam Jet Service rate: INR 549.00'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/svc-1/)).not.toBeInTheDocument();
  });
});
