import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RadioGroup, RadioGroupItem } from './radio-group';

describe('RadioGroup', () => {
  afterEach(() => {
    cleanup();
  });

  it('allows selecting a radio item with accessible roles', () => {
    const onValueChange = vi.fn();
    render(
      <RadioGroup
        aria-label="Slot window"
        defaultValue="morning"
        onValueChange={onValueChange}
      >
        <RadioGroupItem value="morning" aria-label="Morning" />
        <RadioGroupItem value="evening" aria-label="Evening" />
      </RadioGroup>,
    );
    const evening = screen.getByRole('radio', { name: 'Evening' });
    fireEvent.click(evening);
    expect(onValueChange).toHaveBeenCalledWith('evening');
  });
});
