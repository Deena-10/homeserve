import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { Spinner } from './spinner';

describe('Spinner', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders accessible status text', () => {
    render(<Spinner label="Loading bookings" />);
    expect(screen.getByRole('status')).toHaveTextContent('Loading bookings');
  });
});
