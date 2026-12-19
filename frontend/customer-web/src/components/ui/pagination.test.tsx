import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Pagination } from './pagination';

describe('Pagination', () => {
  afterEach(() => {
    cleanup();
  });

  it('calls onPageChange and disables boundary buttons', () => {
    const onPageChange = vi.fn();
    render(
      <Pagination
        page={0}
        totalPages={3}
        totalItems={45}
        onPageChange={onPageChange}
      />,
    );
    expect(
      screen.getByRole('button', { name: 'Previous page' }),
    ).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
    expect(onPageChange).toHaveBeenCalledWith(1);
  });
});
