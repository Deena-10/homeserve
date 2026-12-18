import { AxiosError, AxiosHeaders } from 'axios';
import { describe, expect, it } from 'vitest';
import { extractApiErrorMessage } from './authApi';

function makeAxiosError(data: unknown) {
  return new AxiosError(
    'Request failed',
    'ERR_BAD_REQUEST',
    undefined,
    undefined,
    {
      data,
      status: 400,
      statusText: 'Bad Request',
      headers: {},
      config: { headers: new AxiosHeaders() },
    },
  );
}

describe('extractApiErrorMessage', () => {
  it('formats array fieldErrors returned by backend GlobalExceptionHandler', () => {
    const err = makeAxiosError({
      message: 'Request validation failed',
      fieldErrors: [{ field: 'phone', message: 'Phone is invalid' }],
    });

    expect(extractApiErrorMessage(err, 'Fallback')).toBe(
      'phone: Phone is invalid',
    );
  });

  it('supports record fieldErrors and message fallback', () => {
    const recordErr = makeAxiosError({
      fieldErrors: { email: 'Email already exists' },
    });
    expect(extractApiErrorMessage(recordErr, 'Fallback')).toBe(
      'email: Email already exists',
    );

    const msgErr = makeAxiosError({ message: 'Access denied' });
    expect(extractApiErrorMessage(msgErr, 'Fallback')).toBe('Access denied');

    expect(extractApiErrorMessage(new Error('network'), 'Fallback')).toBe(
      'Fallback',
    );
  });

  it('formats 429 rate limit responses with Retry-After', () => {
    const rateErr = new AxiosError(
      'Too many requests',
      'ERR_BAD_REQUEST',
      undefined,
      undefined,
      {
        data: {},
        status: 429,
        statusText: 'Too Many Requests',
        headers: { 'retry-after': '60' },
        config: { headers: new AxiosHeaders() },
      },
    );
    expect(extractApiErrorMessage(rateErr, 'Fallback')).toBe(
      'Too many attempts. Please wait 60 seconds and try again.',
    );
  });
});
