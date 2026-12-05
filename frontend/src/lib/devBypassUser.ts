import type { User } from '@/types';

/** Synthetic session when VITE_DEV_BYPASS_GUARDS=true (dev only). */
export const DEV_BYPASS_USER: User = {
  id: 'dev-bypass-user',
  name: 'Dev User',
  username: 'devuser',
  email: 'dev@localhost',
  onboarded: true,
  role: 'ADMIN',
  planName: 'Dev',
  passwordLoginEnabled: true,
};
