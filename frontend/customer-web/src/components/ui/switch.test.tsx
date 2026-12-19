import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Switch } from './switch';

describe('Switch', () => {
  afterEach(() => {
    cleanup();
  });

  it('toggles aria-checked on click', () => {
    const onCheckedChange = vi.fn();
    render(
      <Switch aria-label="Email alerts" onCheckedChange={onCheckedChange} />,
    );
    const toggle = screen.getByRole('switch', { name: 'Email alerts' });
    expect(toggle).toHaveAttribute('aria-checked', 'false');
    fireEvent.click(toggle);
    expect(onCheckedChange).toHaveBeenCalledWith(true);
  });
});
