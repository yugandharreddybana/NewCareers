export function StrengthMeter({ percent, hint }: { percent: number; hint: string }) {
  const clamped = Math.max(0, Math.min(100, percent));
  // Primary for healthy strength; amber/red only when the profile still needs work.
  let barColor = 'bg-[rgb(var(--nc-primary))] shadow-[0_0_8px_rgb(var(--nc-primary)/0.35)]';
  if (clamped < 40) {
    barColor = 'bg-red-500';
  } else if (clamped < 70) {
    barColor = 'bg-amber-500';
  }
  return (
    <div className="rounded-xl border border-[rgb(var(--nc-outline-variant))] bg-[rgb(var(--nc-surface-container))] p-4">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-sm font-semibold text-[rgb(var(--nc-on-surface))]">Profile strength</p>
        <p className="text-sm tabular-nums font-medium text-[rgb(var(--nc-on-surface))]">{clamped}%</p>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-[rgb(var(--nc-surface-container-high))]">
        <div
          className={`h-full rounded-full transition-[width] duration-500 ${barColor}`}
          style={{ width: `${clamped}%` }}
          role="progressbar"
          aria-valuenow={clamped}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`Profile strength ${clamped} percent`}
        />
      </div>
      <p className="mt-2 text-xs text-[rgb(var(--nc-on-surface-variant))]">{hint}</p>
    </div>
  );
}
