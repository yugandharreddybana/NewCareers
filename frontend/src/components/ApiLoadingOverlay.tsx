import { useEffect, useState } from 'react';
import { AppLoader } from '@/components/ui/AppLoader';
import { getApiLoadingSnapshot, subscribeApiLoading } from '@/lib/apiLoading';

/** Full-screen loader driven by axios request tracking in `services/api.ts`. */
export function ApiLoadingOverlay() {
  const [snapshot, setSnapshot] = useState(getApiLoadingSnapshot);

  useEffect(() => subscribeApiLoading(() => setSnapshot(getApiLoadingSnapshot())), []);

  return (
    <AppLoader
      layout="overlay"
      active={snapshot.active}
      {...(snapshot.message ? { label: snapshot.message } : {})}
    />
  );
}
