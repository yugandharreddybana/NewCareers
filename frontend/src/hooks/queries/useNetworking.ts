import { useQuery, useQueryClient } from '@tanstack/react-query';
import { networkingApi } from '@/services/networkingApi';

export const networkingQueryKeys = {
  all: ['networking'] as const,
  contacts: () => [...networkingQueryKeys.all, 'contacts'] as const,
};

export function useNetworkingContactsQuery(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: networkingQueryKeys.contacts(),
    // Java returns { contacts, total }; the page expects an array.
    queryFn: () => networkingApi.getContacts().then(r => r.contacts),
    enabled: options?.enabled ?? true,
    staleTime: 30_000,
  });
}

export function useInvalidateNetworking() {
  const qc = useQueryClient();
  return () => void qc.invalidateQueries({ queryKey: networkingQueryKeys.contacts() });
}
