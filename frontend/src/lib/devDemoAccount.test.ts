import { describe, expect, it } from 'vitest';
import { DEV_DEMO_ACCOUNT } from './devDemoAccount';

describe('DEV_DEMO_ACCOUNT', () => {
  it('matches the seeded local admin login', () => {
    expect(DEV_DEMO_ACCOUNT.email).toBe('dev@careerops.ie');
    expect(DEV_DEMO_ACCOUNT.password).toBe('password');
  });
});
