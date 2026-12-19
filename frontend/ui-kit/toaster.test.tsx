import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { Toaster } from './toaster';

describe('Toaster', () => {
  afterEach(() => {
    cleanup();
  });

  it('mounts toast region cleanly', () => {
    const { container } = render(<Toaster />);
    expect(container).toBeInTheDocument();
  });
});
