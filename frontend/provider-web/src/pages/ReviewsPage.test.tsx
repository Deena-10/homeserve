import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as bookingApi from '../lib/bookingApi';
import * as providerApi from '../lib/providerApi';
import { useAuthStore } from '../store/authStore';
import { InvoicePage } from './InvoicePage';
import { ReviewsPage } from './ReviewsPage';

describe('Provider InvoicePage and ReviewsPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useAuthStore.setState({
      accessToken: 'token',
      refreshToken: 'refresh',
      user: {
        id: 'p-1',
        name: 'Karthik',
        email: 'karthik@example.com',
        phone: '9000000003',
        role: 'PROVIDER',
        status: 'ACTIVE',
        emailVerified: false,
        createdAt: '2026-01-01T00:00:00Z',
      },
    });
  });

  afterEach(() => {
    cleanup();
  });

  it('renders invoice and triggers browser print', async () => {
    vi.spyOn(bookingApi, 'fetchJobInvoice').mockResolvedValue({
      id: 'inv-1',
      bookingId: 'bk-1',
      invoiceNumber: 'HS-2026-000002',
      issuedAt: '2026-12-16T12:00:00Z',
      customerId: 'c-1',
      customerName: 'Asha Nair',
      providerId: 'prov-1',
      providerName: 'Karthik Home Care',
      lineItems: [
        {
          serviceName: 'Split AC Checkup',
          priceType: 'FIXED',
          amount: 599,
        },
      ],
      subtotal: 599,
      taxPercent: 0,
      taxAmount: 0,
      totalAmount: 599,
      paymentNote: 'Pay on service',
    });
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/jobs/bk-1/invoice']}>
          <Routes>
            <Route path="/jobs/:id/invoice" element={<InvoicePage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(await screen.findByText('HS-2026-000002')).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole('button', { name: 'Print / Save as PDF' }),
    );
    expect(printSpy).toHaveBeenCalledTimes(1);
  });

  it('renders provider reviews and average rating summary', async () => {
    vi.spyOn(providerApi, 'fetchMyProviderProfile').mockResolvedValue({
      id: 'prov-1',
      displayName: 'Karthik Home Care',
      bio: 'Bio',
      experienceYears: 5,
      city: 'Coimbatore',
      serviceRadiusKm: 15,
      latitude: null,
      longitude: null,
      verificationStatus: 'APPROVED',
      reviewRemarks: null,
      latestRejectionRemarks: null,
      canResubmit: false,
      reviewedAt: '2026-12-01T10:00:00Z',
      ratingAvg: 4.5,
      ratingCount: 2,
      online: true,
      services: [],
      documents: [],
      availability: [],
      createdAt: '2026-12-01T10:00:00Z',
      updatedAt: '2026-12-01T10:00:00Z',
    });
    vi.spyOn(bookingApi, 'fetchMyReviews').mockResolvedValue({
      content: [
        {
          id: 'rev-1',
          bookingId: 'bk-1',
          customerId: 'c-1',
          customerName: 'Asha Nair',
          providerId: 'prov-1',
          serviceName: 'Split AC Checkup',
          rating: 5,
          comment: 'Very punctual and clean',
          createdAt: '2026-12-16T12:00:00Z',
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
        <MemoryRouter>
          <ReviewsPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(
      await screen.findByText('Average Rating: 4.5 (2 reviews)'),
    ).toBeInTheDocument();
    expect(screen.getByText('Very punctual and clean')).toBeInTheDocument();
    expect(screen.getByText('5 / 5 stars')).toBeInTheDocument();
  });
});
