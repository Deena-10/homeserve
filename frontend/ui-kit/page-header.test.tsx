import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { Button } from './button';
import { PageHeader } from './page-header';

describe('PageHeader', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders title, description, breadcrumbs, and actions', () => {
    render(
      <MemoryRouter>
        <PageHeader
          title="My Bookings"
          description="Track scheduled home visits."
          breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Bookings' }]}
          actions={<Button>New booking</Button>}
        />
      </MemoryRouter>,
    );
    expect(
      screen.getByRole('heading', { name: 'My Bookings' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Track scheduled home visits.'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'New booking' }),
    ).toBeInTheDocument();
  });
});
