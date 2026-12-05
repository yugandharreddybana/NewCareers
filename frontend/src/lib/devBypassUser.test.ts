import { describe, expect, it } from 'vitest';
import { DEV_BYPASS_USER } from './devBypassUser';

describe('DEV_BYPASS_USER', () => {
  it('is an onboarded admin suitable for local UI exploration', () => {
    expect(DEV_BYPASS_USER.onboarded).toBe(true);
    expect(DEV_BYPASS_USER.role).toBe('ADMIN');
    expect(DEV_BYPASS_USER.email).toContain('@');
  });
});
