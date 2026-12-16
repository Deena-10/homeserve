import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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
        latestRejectionRemarks: null,
        canResubmit: false,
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
      latestRejectionRemarks: null,
      canResubmit: false,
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

    expect(await screen.findByText(/Waiting for review\./)).toBeInTheDocument();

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

  it('requires bio and shows live approval checklist items', async () => {
    vi.spyOn(providerApi, 'fetchMyProviderProfile').mockResolvedValue({
      id: 'prov-1',
      displayName: 'Ravi Electricals',
      bio: null,
      experienceYears: 5,
      city: 'Chennai',
      serviceRadiusKm: 15,
      latitude: null,
      longitude: null,
      verificationStatus: 'PENDING',
      reviewRemarks: null,
      latestRejectionRemarks: null,
      canResubmit: false,
      reviewedAt: null,
      ratingAvg: 0,
      ratingCount: 0,
      online: false,
      services: [
        {
          serviceId: 'svc-1',
          serviceName: 'Fan Installation',
          categoryName: 'Electrical',
          customPrice: 400,
        },
      ],
      documents: [
        {
          id: 'doc-2',
          docType: 'ADDRESS_PROOF',
          originalName: 'bill.png',
          contentType: 'image/png',
          sizeBytes: 1024,
          status: 'PENDING',
          remarks: null,
          reviewedAt: null,
          createdAt: '2026-01-01T00:00:00Z',
        },
      ],
      availability: [],
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    });
    vi.spyOn(providerApi, 'fetchCatalogServiceOptions').mockResolvedValue([]);
    const updateSpy = vi.spyOn(providerApi, 'updateProviderProfile');

    renderOnboardingPage();

    expect(
      await screen.findByText(
        'What you still need before an admin can approve you',
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Display name saved (Complete)'),
    ).toBeInTheDocument();
    expect(screen.getByText('Bio saved (Missing)')).toBeInTheDocument();
    expect(
      screen.getByText('At least one offered service saved (Complete)'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('At least one ID_PROOF document uploaded (Missing)'),
    ).toBeInTheDocument();

    expect(
      (screen.getByLabelText('Document type') as HTMLSelectElement).value,
    ).toBe('ID_PROOF');
    expect(screen.getAllByText('ADDRESS_PROOF').length).toBeGreaterThanOrEqual(
      2,
    );
    expect(screen.getByText(/bill\.png/)).toBeInTheDocument();
    expect(screen.getAllByText('PENDING').length).toBeGreaterThanOrEqual(2);

    fireEvent.click(screen.getByRole('button', { name: 'Save profile' }));
    expect(await screen.findByText('Bio is required')).toBeInTheDocument();
    expect(updateSpy).not.toHaveBeenCalled();
  });

  it('handles REJECTED resubmit button states, document delete, and SUSPENDED state', async () => {
    const baseRejected = {
      id: 'prov-1',
      displayName: 'Ravi Electricals',
      bio: 'Certified technician',
      experienceYears: 5,
      city: 'Chennai',
      serviceRadiusKm: 15,
      latitude: null,
      longitude: null,
      verificationStatus: 'REJECTED' as const,
      reviewRemarks: 'Upload government ID proof',
      latestRejectionRemarks: 'Upload government ID proof',
      canResubmit: true,
      reviewedAt: '2026-01-01T00:00:00Z',
      ratingAvg: 0,
      ratingCount: 0,
      online: false,
      services: [
        {
          serviceId: 'svc-1',
          serviceName: 'Fan Installation',
          categoryName: 'Electrical',
          customPrice: 400,
        },
      ],
      documents: [
        {
          id: 'doc-wrong',
          docType: 'ADDRESS_PROOF' as const,
          originalName: 'addr.png',
          contentType: 'image/png',
          sizeBytes: 1024,
          status: 'REJECTED' as const,
          remarks: 'Upload government ID proof',
          reviewedAt: '2026-01-01T00:00:00Z',
          createdAt: '2026-01-01T00:00:00Z',
        },
      ],
      availability: [],
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    };

    const fetchSpy = vi
      .spyOn(providerApi, 'fetchMyProviderProfile')
      .mockResolvedValue(baseRejected);
    vi.spyOn(providerApi, 'fetchCatalogServiceOptions').mockResolvedValue([]);
    const deleteSpy = vi
      .spyOn(providerApi, 'deleteProviderDocument')
      .mockResolvedValue();
    const resubmitSpy = vi
      .spyOn(providerApi, 'resubmitProviderVerification')
      .mockResolvedValue({
        ...baseRejected,
        verificationStatus: 'PENDING',
        canResubmit: false,
      });

    renderOnboardingPage();

    expect(
      await screen.findByText(/Upload government ID proof/),
    ).toBeInTheDocument();
    const disabledBtn = screen.getByRole('button', {
      name: 'Request review again',
    });
    expect(disabledBtn).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    await waitFor(() => {
      expect(deleteSpy).toHaveBeenCalledWith('doc-wrong');
    });

    cleanup();
    fetchSpy.mockResolvedValue({
      ...baseRejected,
      documents: [
        {
          id: 'doc-id',
          docType: 'ID_PROOF',
          originalName: 'id.pdf',
          contentType: 'application/pdf',
          sizeBytes: 1024,
          status: 'PENDING',
          remarks: null,
          reviewedAt: null,
          createdAt: '2026-01-01T00:00:00Z',
        },
      ],
    });
    renderOnboardingPage();

    const enabledBtn = await screen.findByRole('button', {
      name: 'Request review again',
    });
    expect(enabledBtn).not.toBeDisabled();
    fireEvent.click(enabledBtn);
    await waitFor(() => {
      expect(resubmitSpy).toHaveBeenCalledTimes(1);
    });

    cleanup();
    fetchSpy.mockResolvedValue({
      ...baseRejected,
      verificationStatus: 'SUSPENDED',
      reviewRemarks: 'Policy hold',
      latestRejectionRemarks: 'Upload government ID proof',
      canResubmit: false,
    });
    renderOnboardingPage();

    expect(
      await screen.findByText(
        /Account suspended: Policy hold\. Contact support\./,
      ),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Request review again' }),
    ).not.toBeInTheDocument();
  });
});
