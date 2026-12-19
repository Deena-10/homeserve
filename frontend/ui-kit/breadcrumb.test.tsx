import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { Breadcrumb } from './breadcrumb';

describe('Breadcrumb', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders breadcrumb nav with aria-current on the active item', () => {
    render(
      <MemoryRouter>
        <Breadcrumb
          items={[
            { label: 'Home', to: '/' },
            { label: 'Services', to: '/services' },
            { label: 'AC Repair' },
          ]}
        />
      </MemoryRouter>,
    );
    expect(
      screen.getByRole('navigation', { name: 'Breadcrumb' }),
    ).toBeInTheDocument();
    expect(screen.getByText('AC Repair')).toHaveAttribute(
      'aria-current',
      'page',
    );
  });
});
