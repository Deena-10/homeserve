import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { StatCard } from './stat-card';

describe('StatCard', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders metric label, value, and hint', () => {
    render(
      <StatCard label="Completed visits" value={12} hint="Across Coimbatore" />,
    );
    expect(screen.getByText('Completed visits')).toBeInTheDocument();
    expect(screen.getByText('12')).toBeInTheDocument();
    expect(screen.getByText('Across Coimbatore')).toBeInTheDocument();
  });
});
