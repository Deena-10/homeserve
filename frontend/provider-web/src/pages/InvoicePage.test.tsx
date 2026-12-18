import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as bookingApi from '../lib/bookingApi';
import { useAuthStore } from '../store/authStore';
import { InvoicePage } from './InvoicePage';

describe('InvoicePage (provider-web)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useAuthStore.setState({
      accessToken: 'token',
      refreshToken: 'refresh',
      user: {
        id: 'p-1',
        name: 'Karthik Rao',
        email: 'provider1@example.com',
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

  it('renders invoice details and calls window.print', async () => {
    vi.spyOn(bookingApi, 'fetchJobInvoice').mockResolvedValue({
      id: 'inv-1',
      bookingId: 'bk-1',
      invoiceNumber: 'HS-2026-000042',
      issuedAt: '2026-12-18T10:00:00Z',
      customerId: 'c-1',
      customerName: 'Asha Nair',
      providerId: 'p-1',
      providerName: 'Karthik Home Care',
      lineItems: [
        {
          serviceName: 'Pipe Leak Repair',
          priceType: 'FIXED',
          amount: 450,
        },
      ],
      subtotal: 450,
      taxPercent: 0,
      taxAmount: 0,
      totalAmount: 450,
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

    expect(await screen.findByText('HS-2026-000042')).toBeInTheDocument();
    expect(screen.getByText('Asha Nair')).toBeInTheDocument();
    expect(
      screen.getByText('Payment Note: Pay on service'),
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: 'Print / Save as PDF' }),
    );
    expect(printSpy).toHaveBeenCalledTimes(1);
  });
});
