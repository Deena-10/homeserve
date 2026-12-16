import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as providerApi from '../lib/providerApi';
import { useAuthStore } from '../store/authStore';
import { ProfilePage } from './ProfilePage';

function renderProfilePage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <ProfilePage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('ProfilePage', () => {
  afterEach(() => {
    cleanup();
  });

  beforeEach(() => {
    vi.restoreAllMocks();
    useAuthStore.setState({
      accessToken: 'provider-token',
      refreshToken: 'provider-refresh',
      user: {
        id: 'p-1',
        name: 'Ravi Kumar',
        email: 'ravi@example.com',
        phone: '9876543211',
        role: 'PROVIDER',
        status: 'ACTIVE',
        emailVerified: true,
        createdAt: '2026-01-01T00:00:00Z',
      },
    });
  });

  it('displays account details, provider summary, service names, and edit links', async () => {
    vi.spyOn(providerApi, 'fetchMyAccountProfile').mockResolvedValue({
      id: 'p-1',
      name: 'Ravi Kumar',
      email: 'ravi@example.com',
      phone: '9876543211',
      photoUrl: 'https://example.com/ravi.jpg',
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    });

    vi.spyOn(providerApi, 'fetchMyProviderProfile').mockResolvedValue({
      id: 'prov-1',
      displayName: 'Ravi Electricals',
      bio: 'Licensed electrician in Chennai',
      experienceYears: 8,
      city: 'Chennai',
      serviceRadiusKm: 15,
      latitude: null,
      longitude: null,
      verificationStatus: 'APPROVED',
      reviewRemarks: 'Verified',
      latestRejectionRemarks: null,
      canResubmit: false,
      reviewedAt: '2026-01-02T00:00:00Z',
      ratingAvg: 4.7,
      ratingCount: 12,
      online: true,
      services: [
        {
          serviceId: 'svc-101',
          serviceName: 'Ceiling Fan Installation',
          categoryName: 'Electrical',
          customPrice: 450,
        },
      ],
      documents: [],
      availability: [],
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-02T00:00:00Z',
    });

    renderProfilePage();

    expect(await screen.findByText('ravi@example.com')).toBeInTheDocument();
    expect(screen.getByText('9876543211')).toBeInTheDocument();
    expect(
      screen.getByText('https://example.com/ravi.jpg'),
    ).toBeInTheDocument();

    expect(await screen.findByText('Ravi Electricals')).toBeInTheDocument();
    expect(
      screen.getByText('Licensed electrician in Chennai'),
    ).toBeInTheDocument();
    expect(screen.getByText('8 years')).toBeInTheDocument();
    expect(screen.getByText('4.7 (12 reviews)')).toBeInTheDocument();
    expect(screen.getByText('APPROVED')).toBeInTheDocument();
    expect(screen.getByText('Online')).toBeInTheDocument();
    expect(
      screen.getByText('Ceiling Fan Installation (Electrical)'),
    ).toBeInTheDocument();
    expect(screen.getByText('INR 450.00')).toBeInTheDocument();
    expect(screen.queryByText(/svc-101/)).not.toBeInTheDocument();

    expect(
      screen.getByRole('link', { name: 'Edit provider profile' }),
    ).toHaveAttribute('href', '/onboarding#business-profile');
    expect(
      screen.getByRole('link', { name: 'Edit offered services' }),
    ).toHaveAttribute('href', '/onboarding#offered-services');
  });

  it('prompts onboarding when provider profile has not been started', async () => {
    vi.spyOn(providerApi, 'fetchMyAccountProfile').mockResolvedValue({
      id: 'p-1',
      name: 'Ravi Kumar',
      email: 'ravi@example.com',
      phone: null,
      photoUrl: null,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    });
    vi.spyOn(providerApi, 'fetchMyProviderProfile').mockResolvedValue(null);

    renderProfilePage();

    expect(
      await screen.findByText(
        'You have not completed your provider onboarding profile yet.',
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Start onboarding' }),
    ).toHaveAttribute('href', '/onboarding');
  });
});
