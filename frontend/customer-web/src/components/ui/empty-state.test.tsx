import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { Button } from './button';
import { EmptyState } from './empty-state';

describe('EmptyState', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders title, description, and optional action', () => {
    render(
      <EmptyState
        title="No bookings yet"
        description="Browse services to schedule your first visit."
        action={<Button>Browse services</Button>}
      />,
    );
    expect(
      screen.getByRole('heading', { name: 'No bookings yet' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Browse services' }),
    ).toBeInTheDocument();
  });
});
