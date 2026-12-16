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
import { ProvidersPage } from './ProvidersPage';

function renderProvidersPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <ProvidersPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('ProvidersPage', () => {
  afterEach(() => {
    cleanup();
  });

  beforeEach(() => {
    vi.restoreAllMocks();
    useAuthStore.setState({
      accessToken: 'admin-token',
      refreshToken: 'admin-refresh',
      user: {
        id: 'a-1',
        name: 'System Admin',
        email: 'admin@homeserve.local',
        phone: '9000000000',
        role: 'ADMIN',
        status: 'ACTIVE',
        emailVerified: true,
        createdAt: '2026-01-01T00:00:00Z',
      },
    });
  });

  it('reviews pending provider, downloads document, and approves', async () => {
    vi.spyOn(providerApi, 'fetchAdminProviders').mockResolvedValue({
      content: [
        {
          id: 'prov-1',
          displayName: 'Ravi Electricals',
          city: 'Chennai',
          experienceYears: 6,
          verificationStatus: 'PENDING',
          resubmitted: true,
          online: false,
          ratingAvg: 0,
          ratingCount: 0,
          services: [
            {
              serviceId: 'svc-1',
              serviceName: 'Fan Installation',
              categoryName: 'Electrical',
              customPrice: 350,
            },
          ],
          createdAt: '2026-01-01T00:00:00Z',
          updatedAt: '2026-01-01T00:00:00Z',
        },
      ],
      page: 0,
      size: 20,
      totalElements: 1,
      totalPages: 1,
    });

    vi.spyOn(providerApi, 'fetchAdminProviderDetail').mockResolvedValue({
      id: 'prov-1',
      userId: 'u-1',
      displayName: 'Ravi Electricals',
      bio: 'Residential electrician',
      experienceYears: 6,
      city: 'Chennai',
      serviceRadiusKm: 15,
      verificationStatus: 'PENDING',
      reviewedBy: null,
      reviewedAt: null,
      reviewRemarks: null,
      ratingAvg: 0,
      ratingCount: 0,
      online: false,
      services: [
        {
          serviceId: 'svc-1',
          serviceName: 'Fan Installation',
          categoryName: 'Electrical',
          customPrice: 350,
        },
      ],
      documents: [
        {
          id: 'doc-1',
          docType: 'ID_PROOF',
          originalName: 'id_card.pdf',
          contentType: 'application/pdf',
          sizeBytes: 2048,
          status: 'PENDING',
          remarks: null,
          reviewedAt: null,
          createdAt: '2026-01-01T00:00:00Z',
        },
      ],
      availability: [],
      verificationHistory: [
        {
          id: 'ev-1',
          fromStatus: null,
          toStatus: 'PENDING',
          actorId: 'u-1',
          remarks: null,
          createdAt: '2026-01-01T00:00:00Z',
        },
        {
          id: 'ev-2',
          fromStatus: 'PENDING',
          toStatus: 'REJECTED',
          actorId: 'a-1',
          remarks: 'Missing ID card',
          createdAt: '2026-01-01T00:10:00Z',
        },
        {
          id: 'ev-3',
          fromStatus: 'REJECTED',
          toStatus: 'PENDING',
          actorId: 'u-1',
          remarks: null,
          createdAt: '2026-01-01T00:20:00Z',
        },
      ],
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    });

    const downloadSpy = vi
      .spyOn(providerApi, 'downloadAdminProviderDocument')
      .mockResolvedValue();

    const verifySpy = vi
      .spyOn(providerApi, 'verifyAdminProvider')
      .mockResolvedValue({
        id: 'prov-1',
        userId: 'u-1',
        displayName: 'Ravi Electricals',
        bio: 'Residential electrician',
        experienceYears: 6,
        city: 'Chennai',
        serviceRadiusKm: 15,
        verificationStatus: 'APPROVED',
        reviewedBy: 'a-1',
        reviewedAt: '2026-01-01T01:00:00Z',
        reviewRemarks: 'Verified OK',
        ratingAvg: 0,
        ratingCount: 0,
        online: false,
        services: [
          {
            serviceId: 'svc-1',
            serviceName: 'Fan Installation',
            categoryName: 'Electrical',
            customPrice: 350,
          },
        ],
        documents: [],
        availability: [],
        verificationHistory: [],
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-01T01:00:00Z',
      });

    renderProvidersPage();

    expect(await screen.findByText('Resubmitted')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Review' }));
    expect(
      await screen.findByText('Residential electrician'),
    ).toBeInTheDocument();
    expect(screen.getByText('PENDING -> REJECTED')).toBeInTheDocument();
    expect(screen.getByText('- Missing ID card')).toBeInTheDocument();
    expect(screen.getByText('REJECTED -> PENDING')).toBeInTheDocument();
    expect(
      screen.getByText(/Fan Installation \(Electrical\)/),
    ).toBeInTheDocument();
    expect(screen.queryByText(/svc-1/)).not.toBeInTheDocument();
    expect(
      screen.getByText('ID proof (ID_PROOF) uploaded (Complete)'),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Download document' }));
    await waitFor(() => {
      expect(downloadSpy).toHaveBeenCalledWith(
        'prov-1',
        'doc-1',
        'id_card.pdf',
      );
    });

    const approveButton = screen.getByRole('button', { name: 'Approve' });
    expect(approveButton).not.toBeDisabled();

    fireEvent.change(screen.getByLabelText('Verification remarks'), {
      target: { value: 'Verified OK' },
    });
    fireEvent.click(approveButton);

    await waitFor(() => {
      expect(verifySpy).toHaveBeenCalledWith('prov-1', {
        status: 'APPROVED',
        remarks: 'Verified OK',
      });
    });
    expect(
      await screen.findByText('Provider Ravi Electricals updated to APPROVED.'),
    ).toBeInTheDocument();
  });

  it('disables Approve and shows missing checklist items when incomplete', async () => {
    vi.spyOn(providerApi, 'fetchAdminProviders').mockResolvedValue({
      content: [
        {
          id: 'prov-2',
          displayName: 'Deena',
          city: 'Coimbatore',
          experienceYears: 0,
          verificationStatus: 'PENDING',
          resubmitted: false,
          online: false,
          ratingAvg: 0,
          ratingCount: 0,
          services: [],
          createdAt: '2026-01-01T00:00:00Z',
          updatedAt: '2026-01-01T00:00:00Z',
        },
      ],
      page: 0,
      size: 20,
      totalElements: 1,
      totalPages: 1,
    });

    vi.spyOn(providerApi, 'fetchAdminProviderDetail').mockResolvedValue({
      id: 'prov-2',
      userId: 'u-2',
      displayName: 'Deena',
      bio: null,
      experienceYears: 0,
      city: 'Coimbatore',
      serviceRadiusKm: 15,
      verificationStatus: 'PENDING',
      reviewedBy: null,
      reviewedAt: null,
      reviewRemarks: null,
      ratingAvg: 0,
      ratingCount: 0,
      online: false,
      services: [],
      documents: [
        {
          id: 'doc-2',
          docType: 'ADDRESS_PROOF',
          originalName: 'addr.png',
          contentType: 'image/png',
          sizeBytes: 1024,
          status: 'PENDING',
          remarks: null,
          reviewedAt: null,
          createdAt: '2026-01-01T00:00:00Z',
        },
      ],
      availability: [],
      verificationHistory: [],
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    });

    renderProvidersPage();

    fireEvent.click(await screen.findByRole('button', { name: 'Review' }));
    expect(
      await screen.findByText('Bio completed (Missing)'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('At least one offered service selected (Missing)'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('ID proof (ID_PROOF) uploaded (Missing)'),
    ).toBeInTheDocument();
    expect(screen.getByText(/Cannot approve yet\. Missing:/)).toBeVisible();
    expect(screen.getByRole('button', { name: 'Approve' })).toBeDisabled();
    expect(screen.getByText('ADDRESS_PROOF')).toBeInTheDocument();
  });

  it('displays server unmetRequirements error alert when verification rejects', async () => {
    vi.spyOn(providerApi, 'fetchAdminProviders').mockResolvedValue({
      content: [
        {
          id: 'prov-3',
          displayName: 'Ravi',
          city: 'Chennai',
          experienceYears: 3,
          verificationStatus: 'PENDING',
          resubmitted: false,
          online: false,
          ratingAvg: 0,
          ratingCount: 0,
          services: [
            {
              serviceId: 'svc-1',
              serviceName: 'Fan Installation',
              categoryName: 'Electrical',
              customPrice: null,
            },
          ],
          createdAt: '2026-01-01T00:00:00Z',
          updatedAt: '2026-01-01T00:00:00Z',
        },
      ],
      page: 0,
      size: 20,
      totalElements: 1,
      totalPages: 1,
    });

    vi.spyOn(providerApi, 'fetchAdminProviderDetail').mockResolvedValue({
      id: 'prov-3',
      userId: 'u-3',
      displayName: 'Ravi',
      bio: 'Electrician',
      experienceYears: 3,
      city: 'Chennai',
      serviceRadiusKm: 10,
      verificationStatus: 'PENDING',
      reviewedBy: null,
      reviewedAt: null,
      reviewRemarks: null,
      ratingAvg: 0,
      ratingCount: 0,
      online: false,
      services: [
        {
          serviceId: 'svc-1',
          serviceName: 'Fan Installation',
          categoryName: 'Electrical',
          customPrice: null,
        },
      ],
      documents: [
        {
          id: 'doc-3',
          docType: 'ID_PROOF',
          originalName: 'id.pdf',
          contentType: 'application/pdf',
          sizeBytes: 1200,
          status: 'PENDING',
          remarks: null,
          reviewedAt: null,
          createdAt: '2026-01-01T00:00:00Z',
        },
      ],
      availability: [],
      verificationHistory: [],
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    });

    const axiosError = Object.assign(new Error('Request failed'), {
      isAxiosError: true,
      response: {
        status: 422,
        data: {
          message: 'Profile incomplete',
          unmetRequirements: ['At least one ID_PROOF document is required'],
        },
      },
    });
    vi.spyOn(providerApi, 'verifyAdminProvider').mockRejectedValue(axiosError);

    renderProvidersPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Review' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Approve' }));

    const alerts = await screen.findAllByRole('alert');
    expect(alerts[0]).toHaveTextContent(
      'At least one ID_PROOF document is required',
    );
  });
});
