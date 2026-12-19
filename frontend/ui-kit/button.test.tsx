import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Button } from './button';

describe('Button', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders variants, sizes, and handles click', () => {
    const onClick = vi.fn();
    render(
      <Button variant="secondary" size="sm" onClick={onClick}>
        Book service
      </Button>,
    );
    const btn = screen.getByRole('button', { name: 'Book service' });
    fireEvent.click(btn);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('disables button and shows loading status when loading is true', () => {
    render(<Button loading>Saving</Button>);
    const btn = screen.getByRole('button', { name: /Saving/i });
    expect(btn).toBeDisabled();
    expect(btn).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByRole('status')).toBeInTheDocument();
  });
});
