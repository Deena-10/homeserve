import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { FormField } from './form-field';
import { Input } from './input';

describe('FormField', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders label, hint, and error alert', () => {
    const { rerender } = render(
      <FormField label="Pincode" htmlFor="pincode" hint="6 digits" required>
        <Input id="pincode" />
      </FormField>,
    );
    expect(screen.getByLabelText(/Pincode/)).toBeInTheDocument();
    expect(screen.getByText('6 digits')).toBeInTheDocument();

    rerender(
      <FormField
        label="Pincode"
        htmlFor="pincode"
        hint="6 digits"
        error="Enter 6 digits"
      >
        <Input id="pincode" />
      </FormField>,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Enter 6 digits');
    expect(screen.queryByText('6 digits')).not.toBeInTheDocument();
  });
});
