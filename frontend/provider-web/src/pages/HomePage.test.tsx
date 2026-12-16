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
import * as api from '../lib/api';
import * as bookingApi from '../lib/bookingApi';
import * as providerApi from '../lib/providerApi';
import { useAuthStore } from '../store/authStore';
import { HomePage } from './HomePage';

describe('HomePage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useAuthStore.setState({
      accessToken: 'token-123',
      refreshToken: 'refresh-123',
      user: {
        id: 'p-1',
        name: 'Ravi',
        email: 'ravi@example.com',
        phone: '9876543211',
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

  it('renders provider portal heading, user info, and gateway health', async () => {
    vi.spyOn(api, 'fetchGatewayHealth').mockResolvedValue({ status: 'UP' });
    vi.spyOn(providerApi, 'fetchMyProviderProfile').mockRejectedValue(
      new Error('404'),
    );

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <HomePage />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(
      screen.getByRole('heading', { name: 'Provider Portal' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Ravi (ravi@example.com) - PROVIDER'),
    ).toBeInTheDocument();
    expect(await screen.findByText('Status: UP')).toBeInTheDocument();
  });

  it('displays open requests for approved online provider and accepts a request', async () => {
    vi.spyOn(api, 'fetchGatewayHealth').mockResolvedValue({ status: 'UP' });
    vi.spyOn(providerApi, 'fetchMyProviderProfile').mockResolvedValue({
      id: 'prov-1',
      displayName: 'Ravi Home Care',
      bio: 'Bio text',
      experienceYears: 5,
      city: 'Coimbatore',
      serviceRadiusKm: 15,
      latitude: null,
      longitude: null,
      verificationStatus: 'APPROVED',
      reviewRemarks: null,
      latestRejectionRemarks: null,
      canResubmit: false,
      reviewedAt: '2026-12-10T10:00:00Z',
      ratingAvg: 4.5,
      ratingCount: 2,
      online: true,
      services: [],
      documents: [],
      availability: [],
      createdAt: '2026-12-01T10:00:00Z',
      updatedAt: '2026-12-10T10:00:00Z',
    });
    vi.spyOn(bookingApi, 'fetchOpenBookingRequests').mockResolvedValue({
      content: [
        {
          id: 'bk-open-1',
          customerFirstName: 'Asha',
          serviceId: 'svc-1',
          serviceName: 'Split AC Checkup',
          categoryName: 'AC Repair',
          priceType: 'FIXED',
          estimatedPrice: 599,
          scheduledStart: '2026-12-20T10:00:00Z',
          scheduledEnd: '2026-12-20T11:00:00Z',
          area: 'Home, Coimbatore 641002',
          city: 'Coimbatore',
          status: 'REQUESTED',
          createdAt: '2026-12-16T10:00:00Z',
        },
      ],
      page: 0,
      size: 10,
      totalElements: 1,
      totalPages: 1,
    });
    vi.spyOn(bookingApi, 'fetchProviderBookings').mockResolvedValue({
      content: [],
      page: 0,
      size: 10,
      totalElements: 0,
      totalPages: 0,
    });
    const acceptSpy = vi
      .spyOn(bookingApi, 'acceptBookingRequest')
      .mockResolvedValue({
        id: 'bk-open-1',
        customerId: 'c-1',
        customerName: 'Asha Nair',
        customerPhone: '9000000001',
        providerId: 'prov-1',
        providerName: 'Ravi Home Care',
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
        problemDescription: 'Check cooling',
        status: 'ACCEPTED',
        cancelReason: null,
        completionOtp: null,
        images: [],
        history: [],
        createdAt: '2026-12-16T10:00:00Z',
        updatedAt: '2026-12-16T10:02:00Z',
      });

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/']}>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/jobs/:id" element={<p>Accepted job page</p>} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(
      await screen.findByText('Customer: Asha - Area: Home, Coimbatore 641002'),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Accept' }));

    await waitFor(() => {
      expect(acceptSpy).toHaveBeenCalledWith('bk-open-1');
    });
    expect(await screen.findByText('Accepted job page')).toBeInTheDocument();
  });
});
