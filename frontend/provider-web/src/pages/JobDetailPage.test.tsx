import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as bookingApi from '../lib/bookingApi';
import { useAuthStore } from '../store/authStore';
import { JobDetailPage } from './JobDetailPage';

describe('JobDetailPage', () => {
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

  it('completes IN_PROGRESS job when valid 6-digit OTP is entered', async () => {
    vi.spyOn(bookingApi, 'fetchJobDetail').mockResolvedValue({
      id: 'bk-1',
      customerId: 'c-1',
      customerName: 'Asha Nair',
      customerPhone: '9000000001',
      providerId: 'prov-1',
      providerName: 'Karthik Home Care',
      serviceId: 'svc-1',
      serviceName: 'Split AC Checkup',
      categoryName: 'AC Repair',
      priceType: 'FIXED',
      estimatedPrice: 599,
      finalPrice: null,
      scheduledStart: '2026-12-20T10:00:00Z',
      scheduledEnd: '2026-12-20T11:00:00Z',
      city: 'Coimbatore',
      addressSnapshot: {
        id: 'addr-1',
        label: 'Home',
        line1: '12 RS Puram',
        line2: null,
        city: 'Coimbatore',
        state: 'TN',
        pincode: '641002',
        latitude: null,
        longitude: null,
      },
      problemDescription: 'AC not cooling',
      status: 'IN_PROGRESS',
      cancelReason: null,
      completionOtp: null,
      images: [],
      history: [],
      createdAt: '2026-12-16T10:00:00Z',
      updatedAt: '2026-12-16T10:00:00Z',
    });

    const statusSpy = vi
      .spyOn(bookingApi, 'updateJobStatus')
      .mockResolvedValue({
        id: 'bk-1',
        customerId: 'c-1',
        customerName: 'Asha Nair',
        customerPhone: '9000000001',
        providerId: 'prov-1',
        providerName: 'Karthik Home Care',
        serviceId: 'svc-1',
        serviceName: 'Split AC Checkup',
        categoryName: 'AC Repair',
        priceType: 'FIXED',
        estimatedPrice: 599,
        finalPrice: 599,
        scheduledStart: '2026-12-20T10:00:00Z',
        scheduledEnd: '2026-12-20T11:00:00Z',
        city: 'Coimbatore',
        addressSnapshot: {
          id: 'addr-1',
          label: 'Home',
          line1: '12 RS Puram',
          line2: null,
          city: 'Coimbatore',
          state: 'TN',
          pincode: '641002',
          latitude: null,
          longitude: null,
        },
        problemDescription: 'AC not cooling',
        status: 'COMPLETED',
        cancelReason: null,
        completionOtp: null,
        images: [],
        history: [],
        createdAt: '2026-12-16T10:00:00Z',
        updatedAt: '2026-12-16T11:00:00Z',
      });

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/jobs/bk-1']}>
          <Routes>
            <Route path="/jobs/:id" element={<JobDetailPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    const otpInput = await screen.findByLabelText('Customer 6-digit OTP');
    fireEvent.change(otpInput, { target: { value: '654321' } });
    fireEvent.click(screen.getByRole('button', { name: 'Complete job' }));

    await waitFor(() => {
      expect(statusSpy).toHaveBeenCalledWith('bk-1', {
        status: 'COMPLETED',
        otp: '654321',
        finalPrice: undefined,
        note: undefined,
      });
    });
    expect(
      await screen.findByText('Status updated to COMPLETED.'),
    ).toBeInTheDocument();
  });
});
