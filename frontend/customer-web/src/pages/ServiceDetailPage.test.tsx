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
import * as catalogApi from '../lib/catalogApi';
import * as providerApi from '../lib/providerApi';
import * as userApi from '../lib/userApi';
import { useAuthStore } from '../store/authStore';
import { ServiceDetailPage } from './ServiceDetailPage';

describe('ServiceDetailPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useAuthStore.setState({
      accessToken: null,
      refreshToken: null,
      user: null,
    });
  });

  afterEach(() => {
    cleanup();
  });

  it('displays service detail metadata and approved providers without raw IDs', async () => {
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
    expect(screen.getAllByText(/599\s*\/\s*per unit/).length).toBeGreaterThan(
      0,
    );
    expect(screen.getByText('60 minutes')).toBeInTheDocument();

    expect(await screen.findByText('CoolAir Experts')).toBeInTheDocument();
    expect(screen.getByText('Online')).toBeInTheDocument();
    expect(screen.getByText(/549/)).toBeInTheDocument();
    expect(screen.queryByText(/svc-1/)).not.toBeInTheDocument();
  });

  it('walks customer through 4-step booking stepper and displays confirmation', async () => {
    useAuthStore.setState({
      accessToken: 'token',
      refreshToken: 'refresh',
      user: {
        id: 'u-1',
        name: 'Asha',
        email: 'asha@example.com',
        phone: '9000000001',
        role: 'CUSTOMER',
        status: 'ACTIVE',
        emailVerified: false,
        createdAt: '2026-01-01T00:00:00Z',
      },
    });

    vi.spyOn(catalogApi, 'fetchPublicService').mockResolvedValue({
      id: 'svc-1',
      categoryId: 'cat-1',
      categoryName: 'AC Repair',
      categorySlug: 'ac-repair',
      name: 'Split AC Checkup',
      description: 'Complete checkup',
      pricingType: 'FIXED',
      basePrice: 599,
      unit: 'per unit',
      durationMinutes: 60,
      active: true,
      createdAt: '2026-01-01T00:00:00Z',
    });
    vi.spyOn(providerApi, 'fetchApprovedProviders').mockResolvedValue({
      content: [],
      page: 0,
      size: 20,
      totalElements: 0,
      totalPages: 0,
    });
    vi.spyOn(userApi, 'fetchMyAddresses').mockResolvedValue([
      {
        id: 'addr-1',
        userId: 'u-1',
        label: 'Home',
        line1: '12 RS Puram',
        line2: null,
        city: 'Coimbatore',
        state: 'Tamil Nadu',
        pincode: '641002',
        latitude: null,
        longitude: null,
        isDefault: true,
        createdAt: '2026-01-01T00:00:00Z',
      },
    ]);
    const createSpy = vi.spyOn(bookingApi, 'createBooking').mockResolvedValue({
      id: 'bk-new',
      customerId: 'u-1',
      customerName: 'Asha',
      customerPhone: '9000000001',
      providerId: null,
      providerName: null,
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
        state: 'Tamil Nadu',
        pincode: '641002',
        latitude: null,
        longitude: null,
      },
      problemDescription: 'AC needs gas topup',
      status: 'REQUESTED',
      cancelReason: null,
      completionOtp: '123456',
      images: [],
      history: [],
      createdAt: '2026-12-16T10:00:00Z',
      updatedAt: '2026-12-16T10:00:00Z',
    });

    const futureIso = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 16);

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

    const scheduleInput = await screen.findByLabelText(
      /Preferred date and time/i,
    );
    fireEvent.change(scheduleInput, { target: { value: futureIso } });
    fireEvent.click(
      screen.getByRole('button', { name: 'Continue to address' }),
    );

    fireEvent.click(
      await screen.findByRole('button', { name: 'Continue to details' }),
    );

    fireEvent.change(await screen.findByLabelText(/Problem description/i), {
      target: { value: 'AC needs gas topup' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Review booking' }));

    fireEvent.click(
      await screen.findByRole('button', { name: 'Request booking' }),
    );

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledTimes(1);
    });
    expect(await screen.findByText('Booking confirmed')).toBeInTheDocument();
    expect(screen.getByText('123456')).toBeInTheDocument();
  });
});
