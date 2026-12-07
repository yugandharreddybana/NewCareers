import { cn } from '@/lib/utils';
import { CmdLoaderMark, type CmdLoaderSize } from '@/components/ui/CmdLoaderMark';
import '@/styles/cmd-loader.css';

export type AppLoaderLayout = 'inline' | 'block' | 'overlay';
export type AppLoaderSize = CmdLoaderSize;

export type AppLoaderProps = {
  layout?: AppLoaderLayout;
  size?: AppLoaderSize;
  label?: string;
  className?: string;
  /** Overlay only - when false, renders nothing. Defaults to true. */
  active?: boolean;
};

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
        <CmdLoaderMark size={size} />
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
          <CmdLoaderMark size={size === 'sm' ? 'md' : size} />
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
      <CmdLoaderMark size={size} />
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
