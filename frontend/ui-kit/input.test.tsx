import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { Input } from './input';

describe('Input', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders input and accepts text changes', () => {
    render(<Input aria-label="Search service" placeholder="AC repair" />);
    const input = screen.getByLabelText('Search service');
    fireEvent.change(input, { target: { value: 'Plumbing' } });
    expect(input).toHaveValue('Plumbing');
  });
});
