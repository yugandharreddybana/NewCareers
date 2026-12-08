/**
 * DevModeBanner - bottom bar when VITE_DEV_BYPASS_GUARDS=true.
 * Absent from production builds (flag forced false in vite.config).
 */
import { useAuth } from '@/context/authCtx';
import { DEV_BYPASS, IS_DEV } from '@/lib/env';

export default function DevModeBanner() {
  const { user } = useAuth();

  if (!IS_DEV || !DEV_BYPASS) return null;

  const label = user
    ? `Dev mode - signed in as ${user.name || user.email || 'Dev User'}`
    : 'Dev mode - auth bypass on (signed out)';

  return (
    <div
      role="status"
      aria-label="Developer mode active"
      className="dev-mode-banner fixed bottom-0 left-0 right-0 z-[9999] bg-amber-500 text-white text-xs font-medium text-center py-1.5 flex items-center justify-center gap-2 select-none print:hidden"
    >
      <span>{label}</span>
      <span className="opacity-50">·</span>
      <span className="opacity-80 font-normal">
        Set <code className="font-mono bg-amber-600 px-1 rounded">VITE_DEV_BYPASS_GUARDS=false</code> to test real auth
      </span>
    </div>
  );
}

DevModeBanner.displayName = 'DevModeBanner';
