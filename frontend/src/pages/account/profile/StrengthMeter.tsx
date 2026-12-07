export function StrengthMeter({ percent, hint }: { percent: number; hint: string }) {
  const clamped = Math.max(0, Math.min(100, percent));
  let barColor = 'bg-[rgb(var(--nc-primary))]';
  if (clamped < 40) {
    barColor = 'bg-red-500';
  } else if (clamped < 70) {
    barColor = 'bg-amber-500';
  } else {
    barColor = 'bg-emerald-500';
  }
  return (
    <div className="rounded-xl border border-[rgb(var(--nc-outline-variant))] bg-[rgb(var(--nc-surface-container-lowest))] p-4">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-sm font-semibold text-[rgb(var(--nc-on-surface))]">Profile strength</p>
        <p className="text-sm tabular-nums text-[rgb(var(--nc-on-surface-variant))]">{clamped}%</p>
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
