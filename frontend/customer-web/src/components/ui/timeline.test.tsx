import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { Timeline } from './timeline';

describe('Timeline', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders chronological status entries', () => {
    render(
      <Timeline
        items={[
          {
            id: '1',
            title: 'Booking created',
            description: 'Waiting for provider',
            timestamp: '19 Dec 2026',
          },
          {
            id: '2',
            title: 'Provider accepted',
            timestamp: '19 Dec 2026',
            active: true,
          },
        ]}
      />,
    );
    expect(screen.getByText('Booking created')).toBeInTheDocument();
    expect(screen.getByText('Provider accepted')).toBeInTheDocument();
  });
});
