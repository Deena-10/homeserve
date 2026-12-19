import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { Textarea } from './textarea';

describe('Textarea', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders textarea and captures input', () => {
    render(<Textarea aria-label="Problem details" />);
    const box = screen.getByLabelText('Problem details');
    fireEvent.change(box, { target: { value: 'Leaking kitchen tap' } });
    expect(box).toHaveValue('Leaking kitchen tap');
  });
});
