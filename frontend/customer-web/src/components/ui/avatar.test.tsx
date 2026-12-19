import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { Avatar } from './avatar';

describe('Avatar', () => {
  afterEach(() => {
    cleanup();
  });

  it('derives initials from name fallback', () => {
    render(<Avatar name="Asha Nair" />);
    expect(screen.getByText('AN')).toBeInTheDocument();
  });
});
