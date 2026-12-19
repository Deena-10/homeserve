import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { Skeleton } from './skeleton';

describe('Skeleton', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders decorative loading placeholder hidden from screen readers', () => {
    const { container } = render(<Skeleton className="h-6 w-32" />);
    const el = container.firstElementChild;
    expect(el).toHaveAttribute('aria-hidden', 'true');
  });
});
