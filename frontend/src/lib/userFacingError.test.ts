import { describe, expect, it } from 'vitest';
import { AxiosError } from 'axios';
import { getUserFacingErrorMessage } from './userFacingError';

describe('getUserFacingErrorMessage', () => {
  it('hides raw 404 status text', () => {
    const err = new AxiosError('Request failed with status code 404');
    err.response = { status: 404, data: {}, statusText: 'Not Found', headers: {}, config: {} as never };
    expect(getUserFacingErrorMessage(err)).not.toMatch(/404/);
    expect(getUserFacingErrorMessage(err)).toContain('unavailable');
  });

  it('does not leak internal server diagnostics', () => {
    const err = {
      status: 500,
      normalizedMessage: 'NullPointerException at com.careerops.service.Foo',
    };
    expect(getUserFacingErrorMessage(err, 'Fallback')).toBe(
      'Our servers had trouble completing that request. Please try again shortly.',
    );
  });

  it('allows safe client-validation phrases', () => {
    const err = {
      status: 400,
      normalizedMessage: 'Enter the 8-digit code from your email.',
    };
    expect(getUserFacingErrorMessage(err, 'Fallback')).toBe(
      'Enter the 8-digit code from your email.',
    );
  });

  it('maps 401 to session expired guidance', () => {
    const err = { status: 401, normalizedMessage: 'Account is no longer active' };
    expect(getUserFacingErrorMessage(err)).toContain('session');
  });

  it('maps generic 403 to permission guidance instead of session expiry', () => {
    const err = { status: 403, normalizedMessage: 'Plan limit reached' };
    expect(getUserFacingErrorMessage(err)).toContain('permission');
    expect(getUserFacingErrorMessage(err)).not.toContain('session');
  });

  it('maps Axios ECONNABORTED timeout to user-safe timeout message without leaking ms', () => {
    const err = new AxiosError('timeout of 180000ms exceeded', 'ECONNABORTED');
    const msg = getUserFacingErrorMessage(err);
    expect(msg.toLowerCase()).toContain('timed out');
    expect(msg).not.toMatch(/180000/);
    expect(msg).not.toMatch(/ECONNABORTED/);
  });

  it('maps Axios ETIMEDOUT and timeout message even if normalizedMessage is set', () => {
    const err = Object.assign(new AxiosError('timeout of 420000ms exceeded', 'ETIMEDOUT'), {
      normalizedMessage: 'timeout of 420000ms exceeded',
    });
    const msg = getUserFacingErrorMessage(err);
    expect(msg.toLowerCase()).toContain('timed out');
    expect(msg).not.toMatch(/420000/);
  });

  it('maps Axios ERR_NETWORK to connection guidance', () => {
    const err = new AxiosError('Network Error', 'ERR_NETWORK');
    expect(getUserFacingErrorMessage(err)).toBe(
      'Could not reach the server. Check your connection and try again.',
    );
  });

  it('maps HTTP 402 to plan limit upgrade guidance', () => {
    const err = { status: 402, normalizedMessage: 'Plan limit exceeded' };
    const msg = getUserFacingErrorMessage(err);
    expect(msg.toLowerCase()).toContain('plan limit');
    expect(msg.toLowerCase()).toContain('upgrade');
  });

  it('maps HTTP 429 and 503 to user-friendly messages', () => {
    expect(getUserFacingErrorMessage({ status: 429, normalizedMessage: '429' })).toContain(
      'Too many requests',
    );
    expect(getUserFacingErrorMessage({ status: 503, normalizedMessage: '503' })).toContain(
      'temporarily unavailable',
    );
  });

  it('allows safe backend skill/budget phrases while scrubbing stack traces', () => {
    const budgetErr = {
      status: 429,
      normalizedMessage: 'Daily token budget exhausted. Please try again tomorrow.',
    };
    expect(getUserFacingErrorMessage(budgetErr)).toBe(
      'Daily token budget exhausted. Please try again tomorrow.',
    );

    const stackErr = {
      status: 500,
      normalizedMessage: 'Daily token budget error at com.careerops.service.TokenService(Foo.java:42)',
    };
    expect(getUserFacingErrorMessage(stackErr)).toBe(
      'Our servers had trouble completing that request. Please try again shortly.',
    );
  });
});
