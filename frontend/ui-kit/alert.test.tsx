import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { Alert, AlertDescription, AlertTitle } from './alert';

describe('Alert', () => {
  afterEach(() => {
    cleanup();
  });

  it('uses alert role for danger and status role for info', () => {
    const { rerender } = render(
      <Alert variant="danger">
        <AlertTitle>Failed</AlertTitle>
        <AlertDescription>Try again later.</AlertDescription>
      </Alert>,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Failed');

    rerender(
      <Alert variant="info">
        <AlertTitle>Saved</AlertTitle>
      </Alert>,
    );
    expect(screen.getByRole('status')).toHaveTextContent('Saved');
  });
});
