import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Stepper } from './stepper';

describe('Stepper', () => {
  afterEach(() => {
    cleanup();
  });

  it('marks current step and lets users jump back to completed steps', () => {
    const onStepSelect = vi.fn();
    render(
      <Stepper
        currentStep={1}
        onStepSelect={onStepSelect}
        steps={[
          { id: 'time', label: 'Date & time' },
          { id: 'addr', label: 'Address' },
          { id: 'confirm', label: 'Confirm' },
        ]}
      />,
    );
    const items = screen.getAllByRole('listitem');
    expect(items[1]).toHaveAttribute('aria-current', 'step');
    fireEvent.click(screen.getByRole('button', { name: /Date & time/i }));
    expect(onStepSelect).toHaveBeenCalledWith(0);
  });
});
