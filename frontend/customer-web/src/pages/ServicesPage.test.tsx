import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as catalogApi from '../lib/catalogApi';
import { ServicesPage } from './ServicesPage';

describe('ServicesPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('lists services and updates search filter without authentication', async () => {
    vi.spyOn(catalogApi, 'fetchPublicCategories').mockResolvedValue([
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
    const servicesSpy = vi
      .spyOn(catalogApi, 'fetchPublicServices')
      .mockResolvedValue({
        content: [
          {
            id: 'svc-1',
            categoryId: 'cat-1',
            categoryName: 'Electrician',
            categorySlug: 'electrician',
            name: '[Sample] Ceiling Fan Repair',
            description: 'Mount and check ceiling fan.',
            pricingType: 'FIXED',
            basePrice: 349,
            unit: 'per fan',
            durationMinutes: 45,
            active: true,
            createdAt: '2026-01-01T00:00:00Z',
          },
        ],
        page: 0,
        size: 12,
        totalElements: 1,
        totalPages: 1,
      });

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/services']}>
          <Routes>
            <Route path="/services" element={<ServicesPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(
      await screen.findByText('[Sample] Ceiling Fan Repair'),
    ).toBeInTheDocument();
    expect(screen.getByText('INR 349.00 / per fan')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Search services'), {
      target: { value: 'Fan' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Search' }));

    await waitFor(() => {
      expect(servicesSpy).toHaveBeenLastCalledWith({
        categoryId: undefined,
        q: 'Fan',
        page: 0,
        size: 12,
      });
    });
  });
});
