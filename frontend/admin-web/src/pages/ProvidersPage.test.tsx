import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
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
          online: false,
          ratingAvg: 0,
          ratingCount: 0,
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
      services: [{ serviceId: 'svc-1', customPrice: 350 }],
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
        services: [{ serviceId: 'svc-1', customPrice: 350 }],
        documents: [],
        availability: [],
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-01T01:00:00Z',
      });

    renderProvidersPage();

    fireEvent.click(await screen.findByRole('button', { name: 'Review' }));
    expect(
      await screen.findByText('Residential electrician'),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Download document' }));
    await waitFor(() => {
      expect(downloadSpy).toHaveBeenCalledWith(
        'prov-1',
        'doc-1',
        'id_card.pdf',
      );
    });

    fireEvent.change(screen.getByLabelText('Verification remarks'), {
      target: { value: 'Verified OK' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));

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
});
