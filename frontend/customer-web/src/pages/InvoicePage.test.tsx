import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as bookingApi from '../lib/bookingApi';
import { useAuthStore } from '../store/authStore';
import { InvoicePage } from './InvoicePage';

describe('InvoicePage (customer-web)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useAuthStore.setState({
      accessToken: 'token',
      refreshToken: 'refresh',
      user: {
        id: 'u-1',
        name: 'Asha Nair',
        email: 'asha@example.com',
        phone: '9000000001',
        role: 'CUSTOMER',
        status: 'ACTIVE',
        emailVerified: false,
        createdAt: '2026-01-01T00:00:00Z',
      },
    });
  });

  afterEach(() => {
    cleanup();
  });

  it('renders invoice snapshot details and triggers browser print', async () => {
    vi.spyOn(bookingApi, 'fetchBookingInvoice').mockResolvedValue({
      id: 'inv-1',
      bookingId: 'bk-1',
      invoiceNumber: 'HS-2026-000001',
      issuedAt: '2026-12-16T12:00:00Z',
      customerId: 'u-1',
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
        <MemoryRouter initialEntries={['/bookings/bk-1/invoice']}>
          <Routes>
            <Route path="/bookings/:id/invoice" element={<InvoicePage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(await screen.findByText('HS-2026-000001')).toBeInTheDocument();
    expect(screen.getByText('Karthik Home Care')).toBeInTheDocument();
    expect(
      screen.getByText('Payment Note: Pay on service'),
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: 'Print / Save as PDF' }),
    );
    expect(printSpy).toHaveBeenCalledTimes(1);
  });
});
