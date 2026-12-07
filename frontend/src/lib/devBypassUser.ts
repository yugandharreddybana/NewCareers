import type { User } from '@/types';

/**
 * Synthetic placeholder while VITE_DEV_BYPASS_GUARDS seed-login is in flight.
 * Must match h2-dev-seed / V110 so a real session can replace this cleanly.
 */
export const DEV_BYPASS_USER: User = {
  id: '00000000-0000-0000-0000-000000000001',
  name: 'Dev User',
  username: 'devuser',
  email: 'dev@careerops.ie',
  onboarded: true,
  role: 'ADMIN',
  planName: 'FREE',
  passwordLoginEnabled: true,
};
