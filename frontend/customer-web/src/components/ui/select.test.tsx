import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from './select';

describe('Select', () => {
  afterEach(() => {
    cleanup();
  });

  it('opens menu and selects an option cleanly', async () => {
    const onValueChange = vi.fn();
    render(
      <Select onValueChange={onValueChange}>
        <SelectTrigger aria-label="Sort order">
          <SelectValue placeholder="Choose order" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="price-asc">Price: Low to High</SelectItem>
          <SelectItem value="name">Name</SelectItem>
        </SelectContent>
      </Select>,
    );

    const trigger = screen.getByRole('combobox', { name: 'Sort order' });
    fireEvent.click(trigger);
    const option = await screen.findByRole('option', {
      name: 'Price: Low to High',
    });
    fireEvent.click(option);
    expect(onValueChange).toHaveBeenCalledWith('price-asc');
  });
});
