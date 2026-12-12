import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as catalogApi from '../lib/catalogApi';
import { useAuthStore } from '../store/authStore';
import { CategoriesPage } from './CategoriesPage';

function renderCategoriesPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <CategoriesPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('CategoriesPage', () => {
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

  it('validates and creates a category, and deactivates an existing one', async () => {
    vi.spyOn(catalogApi, 'fetchAdminCategories')
      .mockResolvedValueOnce([
        {
          id: 'cat-1',
          name: 'Electrician',
          slug: 'electrician',
          description: 'Electrical repairs',
          iconUrl: null,
          active: true,
          createdAt: '2026-01-01T00:00:00Z',
        },
      ])
      .mockResolvedValue([
        {
          id: 'cat-1',
          name: 'Electrician',
          slug: 'electrician',
          description: 'Electrical repairs',
          iconUrl: null,
          active: true,
          createdAt: '2026-01-01T00:00:00Z',
        },
        {
          id: 'cat-2',
          name: 'Solar Care',
          slug: 'solar-care',
          description: null,
          iconUrl: null,
          active: true,
          createdAt: '2026-01-01T00:00:00Z',
        },
      ]);

    const createSpy = vi.spyOn(catalogApi, 'createCategory').mockResolvedValue({
      id: 'cat-2',
      name: 'Solar Care',
      slug: 'solar-care',
      description: null,
      iconUrl: null,
      active: true,
      createdAt: '2026-01-01T00:00:00Z',
    });
    const deactivateSpy = vi
      .spyOn(catalogApi, 'deactivateCategory')
      .mockResolvedValue();

    renderCategoriesPage();

    expect(await screen.findByText('Electrician')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Add category' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save category' }));
    expect(
      await screen.findByText('Category name must be at least 2 characters'),
    ).toBeInTheDocument();
    expect(createSpy).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText('Category name'), {
      target: { value: 'Solar Care' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save category' }));

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledTimes(1);
    });
    expect(createSpy.mock.calls[0]?.[0]).toEqual({
      name: 'Solar Care',
      description: null,
      iconUrl: null,
      active: true,
    });

    const deactivateButtons = await screen.findAllByRole('button', {
      name: 'Deactivate',
    });
    fireEvent.click(deactivateButtons[0]);

    await waitFor(() => {
      expect(deactivateSpy).toHaveBeenCalledWith('cat-1');
    });
  });
});
