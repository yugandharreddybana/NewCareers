import { api } from './api';
import { tokenStore } from '@/lib/tokenStore';
import type { User } from '@/types';

export const securityApi = {
  changePassword: async (body: {
    currentPassword: string;
    newPassword: string;
  }): Promise<{ token?: string; user: User }> => {
    const r = await api.patch<{ token?: string; user: User }>('/account/password', body);
    if (r.data.token) tokenStore.setAccessOnly(r.data.token);
    return r.data;
  },
};
