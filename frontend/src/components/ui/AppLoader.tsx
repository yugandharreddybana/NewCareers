import { cn } from '@/lib/utils';

export type AppLoaderLayout = 'inline' | 'block' | 'overlay';
export type AppLoaderSize = 'sm' | 'md' | 'lg';

export type AppLoaderProps = {
  layout?: AppLoaderLayout;
  size?: AppLoaderSize;
  label?: string;
  className?: string;
  /** Overlay only - when false, renders nothing. Defaults to true. */
  active?: boolean;
};

const SIZE_CLASS: Record<AppLoaderSize, string> = {
  sm: 'h-4 w-4 border-2',
  md: 'h-8 w-8 border-2',
  lg: 'h-10 w-10 border-[3px]',
};

function SpinnerRing({ size, className }: { size: AppLoaderSize; className?: string }) {
  return (
    <span
      className={cn(
        SIZE_CLASS[size],
        'rounded-full border-border border-t-primary animate-spin shrink-0',
        className,
      )}
      aria-hidden
    />
  );
}

/**
 * Single app-wide loading indicator. Use everywhere async work is visible.
 * - inline: buttons, rows, toggles
 * - block: cards, tabs, modals, tables
 * - overlay: route transitions + long-running jobs (Fetch Jobs, etc.)
 */
export function AppLoader({
  layout = 'block',
  size = 'md',
  label,
  className,
  active = true,
}: AppLoaderProps) {
  if (layout === 'overlay' && !active) return null;

  const labelNode = label ? (
    <span className="text-sm text-on-surface-variant font-medium">{label}</span>
  ) : (
    <span className="sr-only">Loading</span>
  );

  if (layout === 'inline') {
    return (
      <span
        className={cn('inline-flex items-center gap-2', className)}
        role="status"
        aria-live="polite"
        aria-busy="true"
      >
        <SpinnerRing size={size} />
        {labelNode}
      </span>
    );
  }

  if (layout === 'overlay') {
    return (
      <div
        className={cn(
          'fixed inset-0 z-[10500] flex items-center justify-center bg-background/80 pointer-events-auto',
          className,
        )}
      >
        <div
          className="bg-surface-container-lowest border border-border rounded-xl px-8 py-6 flex flex-col items-center text-center gap-3 min-w-[200px] shadow-card"
          role="status"
          aria-live="polite"
          aria-busy="true"
        >
          <SpinnerRing size={size === 'sm' ? 'md' : size} />
          {label ? (
            <p className="text-sm text-on-surface font-medium max-w-xs">{label}</p>
          ) : (
            <span className="sr-only">Loading</span>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn('w-full flex flex-col items-center justify-center gap-3 py-12', className)}
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <SpinnerRing size={size} />
      {labelNode}
    </div>
  );
}

/** Full-viewport wait for Suspense / auth gates. */
export function PageLoader({ label = 'Please wait' }: { label?: string } = {}) {
  return <AppLoader layout="overlay" size="lg" label={label} />;
}

/** Controlled fullscreen overlay (e.g. axios mutation tracker). */
export function LoadingOverlay({
  active,
  message,
}: {
  active: boolean;
  message?: string;
}) {
  return (
    <AppLoader
      layout="overlay"
      active={active}
      {...(message ? { label: message } : {})}
    />
  );
}

export default AppLoader;
