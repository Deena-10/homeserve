import { AxiosError, AxiosHeaders } from 'axios';
import { describe, expect, it } from 'vitest';
import { extractApiErrorMessage } from './authApi';

function makeAxiosError(
  status: number,
  data: unknown,
  headers: Record<string, string> = {},
) {
  return new AxiosError(
    'Request failed',
    'ERR_BAD_REQUEST',
    undefined,
    undefined,
    {
      data,
      status,
      statusText: 'Error',
      headers,
      config: { headers: new AxiosHeaders() },
    },
  );
}

describe('extractApiErrorMessage', () => {
  it('formats 429 rate limit responses clearly', () => {
    const withMsg = makeAxiosError(
      429,
      { message: 'Too many login attempts. Please wait 30 seconds.' },
      { 'retry-after': '30' },
    );
    expect(extractApiErrorMessage(withMsg, 'Fallback')).toBe(
      'Too many login attempts. Please wait 30 seconds.',
    );

    const headerOnly = makeAxiosError(429, {}, { 'retry-after': '45' });
    expect(extractApiErrorMessage(headerOnly, 'Fallback')).toBe(
      'Too many attempts. Please wait 45 seconds and try again.',
    );
  });

  it('formats field errors and message fallbacks', () => {
    const err = makeAxiosError(400, {
      fieldErrors: [{ field: 'email', message: 'Invalid email' }],
    });
    expect(extractApiErrorMessage(err, 'Fallback')).toBe(
      'email: Invalid email',
    );
  });
});
