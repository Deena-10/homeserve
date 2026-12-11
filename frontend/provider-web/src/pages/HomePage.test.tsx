import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import * as api from '../lib/api';
import { HomePage } from './HomePage';

describe('HomePage', () => {
  it('renders provider portal heading and gateway health', async () => {
    vi.spyOn(api, 'fetchGatewayHealth').mockResolvedValue({ status: 'UP' });

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <HomePage />
      </QueryClientProvider>,
    );

    expect(
      screen.getByRole('heading', { name: 'Provider Portal' }),
    ).toBeInTheDocument();
    expect(await screen.findByText('Status: UP')).toBeInTheDocument();
  });
});
