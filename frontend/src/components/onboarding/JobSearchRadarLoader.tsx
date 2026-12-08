import { AppLoader } from '@/components/ui/AppLoader';
import type { OnboardingDeliveryStatus } from '@/services/api';

type Props = {
  /** e.g. "Dublin, Ireland" → location line under the main message */
  locationHint?: string;
  status?: OnboardingDeliveryStatus | null;
  failedMessage?: string | null;
  onRetry?: () => void;
  onContinue?: () => void;
};

const STAGE_LABELS: Record<string, string> = {
  reading_cv: 'Reading your CV',
  normalizing_cv: 'Preparing your profile',
  fetching_jobs: 'Searching job boards',
  evaluating_jobs: 'AI matching roles',
  ready_partial: 'Matches ready',
  ready: 'All matches loaded',
  failed: 'Matching paused',
};

export function JobSearchRadarLoader({
  locationHint,
  status,
  failedMessage,
  onRetry,
  onContinue,
}: Props) {
  const isFailed = status?.stage === 'failed' || Boolean(failedMessage);

  const locationLine = locationHint?.trim()
    ? `${locationHint.trim()} - scanning boards`
    : 'Dublin, Ireland - scanning boards';

  const headline = isFailed
    ? 'We could not finish matching'
    : status?.message?.trim() || 'AI Matching in Progress';

  const stageLabel = status?.stage ? (STAGE_LABELS[status.stage] ?? status.stage) : 'Starting';

  const subline = isFailed
    ? failedMessage ??
      status?.error ??
      'Check your connection and try again, or continue to the dashboard if some matches are already ready.'
    : status && status.evaluatedCount > 0 && status.stage === 'evaluating_jobs'
      ? `${status.evaluatedCount} of ${status.minRequired}+ roles evaluated`
      : status?.jobsDiscovered
        ? `${status.jobsDiscovered} roles discovered`
        : 'Scanning 2,500+ job boards across Europe…';

  return (
    <div
      className="fixed inset-0 z-[10050] bg-background/90 flex flex-col items-center justify-center min-h-screen overflow-hidden"
      role="status"
      aria-live="polite"
      aria-busy={!isFailed}
      aria-label={headline}
    >
      <div className="relative flex flex-col items-center justify-center text-center p-8 max-w-md gap-4">
        {!isFailed ? (
          <AppLoader layout="block" size="lg" label={headline} className="py-4" />
        ) : (
          <h2 className="text-xl font-semibold text-on-surface">{headline}</h2>
        )}

        <p className="text-sm text-on-surface-variant">{locationLine}</p>
        <p className="text-sm text-on-surface-variant">{subline}</p>
        {!isFailed && status?.stage ? (
          <p className="text-xs font-medium uppercase tracking-wide text-on-surface-variant">
            {stageLabel}
          </p>
        ) : null}

        {isFailed ? (
          <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
            {onRetry ? (
              <button
                type="button"
                onClick={onRetry}
                className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-on-primary"
              >
                Try again
              </button>
            ) : null}
            {onContinue ? (
              <button
                type="button"
                onClick={onContinue}
                className="rounded-lg border border-outline-variant px-4 py-2 text-sm font-medium text-on-surface"
              >
                Continue to dashboard
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
