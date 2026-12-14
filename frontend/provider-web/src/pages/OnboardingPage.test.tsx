import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as providerApi from '../lib/providerApi';
import { useAuthStore } from '../store/authStore';
import { OnboardingPage } from './OnboardingPage';

function renderOnboardingPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <OnboardingPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('OnboardingPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useAuthStore.setState({
      accessToken: 'provider-token',
      refreshToken: 'provider-refresh',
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

  it('creates provider profile when missing', async () => {
    vi.spyOn(providerApi, 'fetchMyProviderProfile').mockResolvedValue(null);
    vi.spyOn(providerApi, 'fetchCatalogServiceOptions').mockResolvedValue([]);
    const createSpy = vi
      .spyOn(providerApi, 'createProviderProfile')
      .mockResolvedValue({
        id: 'prov-1',
        displayName: 'Ravi Electricals',
        bio: 'Certified technician',
        experienceYears: 5,
        city: 'Chennai',
        serviceRadiusKm: 15,
        latitude: null,
        longitude: null,
        verificationStatus: 'PENDING',
        reviewRemarks: null,
        reviewedAt: null,
        ratingAvg: 0,
        ratingCount: 0,
        online: false,
        services: [],
        documents: [],
        availability: [],
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-01T00:00:00Z',
      });

    renderOnboardingPage();

    expect(await screen.findByText('NOT_STARTED')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Display name'), {
      target: { value: 'Ravi Electricals' },
    });
    fireEvent.change(screen.getByLabelText('City'), {
      target: { value: 'Chennai' },
    });
    fireEvent.change(screen.getByLabelText('Bio'), {
      target: { value: 'Certified technician' },
    });
    fireEvent.change(screen.getByLabelText('Experience years'), {
      target: { value: '5' },
    });
    fireEvent.change(screen.getByLabelText('Service radius (km)'), {
      target: { value: '15' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save profile' }));

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledTimes(1);
    });
    expect(createSpy.mock.calls[0]?.[0]).toEqual({
      displayName: 'Ravi Electricals',
      bio: 'Certified technician',
      experienceYears: 5,
      city: 'Chennai',
      serviceRadiusKm: 15,
      latitude: null,
      longitude: null,
    });
  });

  it('shows verification banner and uploads document for existing profile', async () => {
    vi.spyOn(providerApi, 'fetchMyProviderProfile').mockResolvedValue({
      id: 'prov-1',
      displayName: 'Ravi Electricals',
      bio: 'Certified technician',
      experienceYears: 5,
      city: 'Chennai',
      serviceRadiusKm: 15,
      latitude: null,
      longitude: null,
      verificationStatus: 'PENDING',
      reviewRemarks: null,
      reviewedAt: null,
      ratingAvg: 0,
      ratingCount: 0,
      online: false,
      services: [],
      documents: [],
      availability: [],
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    });
    vi.spyOn(providerApi, 'fetchCatalogServiceOptions').mockResolvedValue([]);
    const uploadSpy = vi
      .spyOn(providerApi, 'uploadProviderDocument')
      .mockResolvedValue({
        id: 'doc-1',
        docType: 'ID_PROOF',
        originalName: 'id.pdf',
        contentType: 'application/pdf',
        sizeBytes: 1200,
        status: 'PENDING',
        remarks: null,
        reviewedAt: null,
        createdAt: '2026-01-01T00:00:00Z',
      });

    renderOnboardingPage();

    expect(await screen.findByText('PENDING')).toBeInTheDocument();

    const file = new File(['%PDF-1.4'], 'id.pdf', { type: 'application/pdf' });
    fireEvent.change(screen.getByLabelText('Document file'), {
      target: { files: [file] },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Upload document' }));

    await waitFor(() => {
      expect(uploadSpy).toHaveBeenCalledWith('ID_PROOF', file);
    });
    expect(await screen.findByText('Document uploaded.')).toBeInTheDocument();
  });
});
