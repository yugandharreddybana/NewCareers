/**
 * DevModeBanner - bottom bar when VITE_DEV_BYPASS_GUARDS=true.
 * Absent from production builds (flag forced false in vite.config).
 */
import { DEV_BYPASS, IS_DEV } from '@/lib/env';

export default function DevModeBanner() {
  if (!IS_DEV || !DEV_BYPASS) return null;

  return (
    <div
      role="status"
      aria-label="Developer mode active"
      className="fixed bottom-0 left-0 right-0 z-[9999] bg-amber-500 text-white text-xs font-medium text-center py-1.5 flex items-center justify-center gap-2 select-none"
    >
      <span>Dev mode - signed in as Dev User (no login)</span>
      <span className="opacity-50">·</span>
      <span className="opacity-80 font-normal">
        Set <code className="font-mono bg-amber-600 px-1 rounded">VITE_DEV_BYPASS_GUARDS=false</code> to test real auth
      </span>
    </div>
  );
}

DevModeBanner.displayName = 'DevModeBanner';
