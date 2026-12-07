import { AppLoader } from '@/components/ui/AppLoader';
import { ACTIVE_CMD_LOADER, CmdLoaderMark } from '@/components/ui/CmdLoaderMark';

/**
 * Dev preview: /dev/loaders — Sweep is the only app loader.
 */
export default function LoaderPreviewPage() {
  return (
    <div className="min-h-screen bg-[var(--bg-app)] text-[var(--text-primary)] font-[family-name:var(--font-ui)]">
      <div className="max-w-3xl mx-auto px-6 py-10 space-y-10">
        <header className="space-y-2 border-b border-[var(--border)] pb-6">
          <p className="section-label text-[11px] uppercase tracking-[0.14em] text-[var(--text-tertiary)]">
            Command Surface · loader
          </p>
          <h1 className="text-2xl font-semibold tracking-tight">Sweep — sole app loader</h1>
          <p className="text-sm text-[var(--text-secondary)] max-w-2xl">
            Active mark is{' '}
            <code className="font-cmd-mono text-[13px] text-[var(--brand)]">{ACTIVE_CMD_LOADER}</code>
            {' '}in <code className="font-cmd-mono text-[13px]">CmdLoaderMark.tsx</code>.
            Ring, signal, live, and bracket are removed.
          </p>
        </header>

        <section className="rounded-xl border border-[var(--brand)] bg-[var(--bg-surface)] p-6 space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="section-label text-[11px] uppercase tracking-[0.14em] text-[var(--text-tertiary)]">
                Preview · Sweep
              </p>
              <h2 className="text-lg font-semibold mt-1">Layouts (inline / block / overlay card)</h2>
            </div>
            <p className="font-cmd-mono text-xs text-[var(--cmd-live)]">LIVE · sweep</p>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <div className="rounded-lg border border-[var(--border)] p-4 space-y-3">
              <p className="font-cmd-mono text-[11px] text-[var(--text-tertiary)]">INLINE</p>
              <button
                type="button"
                className="inline-flex items-center gap-2 h-10 px-4 rounded-[10px] bg-primary text-on-primary text-sm font-medium"
              >
                <AppLoader layout="inline" size="sm" className="gap-0" />
                Save changes
              </button>
            </div>

            <div className="rounded-lg border border-[var(--border)] p-4 space-y-3">
              <p className="font-cmd-mono text-[11px] text-[var(--text-tertiary)]">BLOCK</p>
              <AppLoader layout="block" size="md" label="Loading matches…" className="py-8" />
            </div>

            <div className="rounded-lg border border-[var(--border)] p-4 space-y-3 bg-[var(--bg-raised)]">
              <p className="font-cmd-mono text-[11px] text-[var(--text-tertiary)]">OVERLAY CARD</p>
              <div className="bg-surface-container-lowest border border-border rounded-xl px-6 py-5 flex flex-col items-center gap-3">
                <CmdLoaderMark size="lg" />
                <p className="text-sm font-cmd-mono tracking-wide text-on-surface">Comparing jobs…</p>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
