import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RatingStars } from './rating-stars';

describe('RatingStars', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders read-only rating label and supports keyboard input mode', () => {
    const { rerender } = render(<RatingStars value={4.5} readOnly />);
    expect(
      screen.getByRole('img', { name: '4.5 out of 5 stars' }),
    ).toBeInTheDocument();

    const onChange = vi.fn();
    rerender(
      <RatingStars
        value={3}
        readOnly={false}
        onChange={onChange}
        label="Service quality"
      />,
    );
    const fourStars = screen.getByRole('radio', { name: '4 stars' });
    fireEvent.click(fourStars);
    expect(onChange).toHaveBeenCalledWith(4);

    fireEvent.keyDown(screen.getByRole('radio', { name: '3 stars' }), {
      key: 'ArrowRight',
    });
    expect(onChange).toHaveBeenCalledWith(4);
  });
});
