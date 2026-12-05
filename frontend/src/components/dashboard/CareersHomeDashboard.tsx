import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '@/context/authCtx';
import { PageMeta } from '@/components/PageMeta';
import { TopMatchCard } from '@/components/dashboard/TopMatchCard';
import { useFetchLiveJobMutation, useJobsList, useJobsStats, useProfileQuery } from '@/hooks/queries';
import { onboardingApi, type OnboardingDeliveryStatus } from '@/services/api';
import { queryKeys } from '@/lib/queryKeys';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { JobCard, Profile } from '@/types';
import { isApiError } from '@/types';
import { getUserFacingErrorMessage } from '@/lib/userFacingError';
import { normalizeJobCard } from '@/lib/normalizeJobCard';
import { fetchJobsOrchestrated, pollPipelineJobSearch } from '@/lib/pipelineJobSearch';
import { DashboardUserAnalytics } from '@/components/dashboard/DashboardUserAnalytics';
import { AppLoader } from '@/components/ui/AppLoader';
import {
  HOME_APP_TOUR_STEPS,
  HOME_TOUR_STORAGE_KEY,
  ProductTour,
} from '@/components/onboarding/ProductTour';
import { readLocalStorage, writeLocalStorage } from '@/lib/utils';

export const WELCOME_PENDING_KEY = 'nc_welcome_pending';

export function readWelcomePendingFlag(): boolean {
  try {
    return sessionStorage.getItem(WELCOME_PENDING_KEY) === '1';
  } catch {
    return false;
  }
}

export function clearWelcomePendingFlag(): void {
  try {
    sessionStorage.removeItem(WELCOME_PENDING_KEY);
  } catch {
    // ignore
  }
}

export function setWelcomePendingFlag(): void {
  try {
    sessionStorage.setItem(WELCOME_PENDING_KEY, '1');
  } catch {
    // ignore
  }
}

const ACTIVE_DELIVERY_STAGES = new Set([
  'reading_cv',
  'normalizing_cv',
  'fetching_jobs',
  'evaluating_jobs',
]);

/** Never surface SQL / stack traces from delivery status to the dashboard. */
function sanitizeDeliveryError(raw?: string | null): string | null {
  if (!raw?.trim()) return null;
  if (/duplicate key|constraint|jdbc|hibernate|insert into|org\.|sql\b/i.test(raw) || raw.length > 240) {
    return 'Job matching hit a snag - try again in a moment.';
  }
  return raw;
}

function emptyMatchesMessage(
  delivery: OnboardingDeliveryStatus | undefined,
  visibleMatches: number,
  pipelineTotal: number,
  minMatchHint?: number,
): string {
  if (visibleMatches > 0) {
    return `You have ${visibleMatches} role${visibleMatches === 1 ? '' : 's'} matching your filters - open the job board to view them.`;
  }
  if (pipelineTotal > 0 && minMatchHint != null) {
    return `${pipelineTotal} role${pipelineTotal === 1 ? '' : 's'} in your tracker are below your ${minMatchHint}% match threshold. Lower the minimum on Account settings or use Find Jobs Now.`;
  }
  if (!delivery || delivery.stage === 'idle') {
    return 'Job matching has not run yet. Finish onboarding (upload a CV on the last step) or use Run job matching below.';
  }
  if (delivery.stage === 'failed') {
    return (
      sanitizeDeliveryError(delivery.error) ??
      delivery.message ??
      'Job matching could not find enough roles that pass your filters.'
    );
  }
  if (ACTIVE_DELIVERY_STAGES.has(delivery.stage)) {
    return `${delivery.message || 'Still matching jobs…'} Refresh in a moment or wait for matching to finish.`;
  }
  if (delivery.stage === 'ready' || delivery.stage === 'ready_partial') {
    return 'Matching finished, but no roles matched your target roles and location yet. Try Fetch jobs on the tracker or run job matching again.';
  }
  return 'No pipeline matches yet. Your onboarding job matching may still be processing, or live sources returned no roles that passed your filters.';
}

function nextStepCopy(args: {
  celebrate: boolean;
  matchesLoading: boolean;
  matchCount: number;
  interviews: number;
  offers: number;
  pipelineTotal: number;
}): { title: string; detail: string; actionLabel?: string; actionTo?: string } {
  const { celebrate, matchesLoading, matchCount, interviews, offers, pipelineTotal } = args;
  if (celebrate) {
    return {
      title: 'Profile ready',
      detail: 'Matching is live. Review your top roles and move the ones that fit into your pipeline.',
      actionLabel: 'View matches',
      actionTo: '#top-matches',
    };
  }
  if (offers > 0) {
    return {
      title: 'Offers need a decision',
      detail: `${offers} offer${offers === 1 ? '' : 's'} in your pipeline - review next steps on the job board.`,
      actionLabel: 'Open jobs',
      actionTo: '/jobs',
    };
  }
  if (interviews > 0) {
    return {
      title: 'Interviews in progress',
      detail: `${interviews} interview${interviews === 1 ? '' : 's'} tracked. Prep or update status on Jobs.`,
      actionLabel: 'Open jobs',
      actionTo: '/jobs',
    };
  }
  if (!matchesLoading && matchCount > 0) {
    return {
      title: 'Matches ready',
      detail: `${matchCount} role${matchCount === 1 ? '' : 's'} above your match threshold. Pick one and apply or save it.`,
      actionLabel: 'View all matches',
      actionTo: '/jobs',
    };
  }
  if (!matchesLoading && pipelineTotal === 0) {
    return {
      title: 'No roles tracked yet',
      detail: 'Run matching or find jobs to fill your pipeline.',
      actionLabel: 'Find jobs',
      actionTo: '#top-matches',
    };
  }
  return {
    title: 'Dashboard',
    detail: 'Track matches, applications, and permit signals from one place.',
  };
}

type Props = {
  celebrate?: boolean;
  /** Rendered after top matches, before user analytics (e.g. permit intelligence). */
  beforeFastTrack?: ReactNode;
  /** When provided, skips an internal GET /profile (parent owns the query). */
  profile?: Profile | null;
};

export function CareersHomeDashboard({ celebrate = false, beforeFastTrack, profile: profileProp }: Props) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const matchesRef = useRef<HTMLDivElement>(null);
  const pipelineAbortRef = useRef<AbortController | null>(null);
  const queryClient = useQueryClient();

  useEffect(() => () => { pipelineAbortRef.current?.abort(); }, []);

  useEffect(() => {
    if (celebrate) {
      void queryClient.invalidateQueries({ queryKey: queryKeys.jobs.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.discovery.all });
    }
  }, [celebrate, queryClient]);

  const { data: profileFromQuery } = useProfileQuery({
    enabled: Boolean(user) && profileProp === undefined,
  });
  const profile = profileProp !== undefined ? profileProp : profileFromQuery;
  const {
    data: jobsList,
    isLoading: matchesLoading,
    isFetching: matchesFetching,
    isError: matchesQueryError,
    refetch: refetchJobs,
  } = useJobsList({ enabled: Boolean(user) });
  const { data: kanbanStats } = useJobsStats({ enabled: Boolean(user) });
  const fetchLive = useFetchLiveJobMutation();
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [prependedJob, setPrependedJob] = useState<JobCard | null>(null);
  const [matchingInFlight, setMatchingInFlight] = useState(false);
  const [celebrateDismissed, setCelebrateDismissed] = useState(false);
  const [tourActive, setTourActive] = useState(false);
  const [tourDone, setTourDone] = useState(() => Boolean(readLocalStorage(HOME_TOUR_STORAGE_KEY)));

  useEffect(() => {
    if (!celebrate || tourDone) return;
    const t = window.setTimeout(() => setTourActive(true), 700);
    return () => window.clearTimeout(t);
  }, [celebrate, tourDone]);

  const finishTour = useCallback(() => {
    writeLocalStorage(HOME_TOUR_STORAGE_KEY, '1');
    setTourDone(true);
    setTourActive(false);
  }, []);

  /** Same filtered pipeline as /jobs (server applies profile minMatchPercent). */
  const jobsFromPipeline = (jobsList?.items ?? []).slice(0, 6);
  const jobs = prependedJob
    ? [prependedJob, ...jobsFromPipeline.filter(j => j.userJobId !== prependedJob.userJobId)].slice(0, 6)
    : jobsFromPipeline;
  const visibleMatches = jobsList?.totalCount ?? jobsFromPipeline.length;
  const pipelineTotal = jobsList?.pipelineTotal ?? visibleMatches;

  const showDeliveryStatus = Boolean(user) && !matchesLoading && jobs.length === 0;

  const runMatching = useMutation({
    mutationFn: () => onboardingApi.startDelivery(true),
    onMutate: () => {
      setMatchingInFlight(true);
    },
    onSuccess: (data) => {
      const active = ['reading_cv', 'normalizing_cv', 'fetching_jobs', 'evaluating_jobs'].includes(
        data.stage?.toLowerCase() ?? '',
      );
      toast.success(
        active
          ? 'Job matching started - this can take a few minutes.'
          : (data.message || 'Job matching is already up to date.'),
      );
      void queryClient.invalidateQueries({ queryKey: queryKeys.onboarding.delivery() });
      void queryClient.invalidateQueries({ queryKey: queryKeys.jobs.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.discovery.all });
    },
    onError: (err: unknown) => {
      setMatchingInFlight(false);
      toast.error(getUserFacingErrorMessage(err, 'Could not start job matching.'));
    },
  });

  const { data: deliveryStatus } = useQuery({
    queryKey: queryKeys.onboarding.delivery(),
    queryFn: () => onboardingApi.deliveryStatus(),
    enabled: showDeliveryStatus || matchingInFlight,
    refetchInterval: query => {
      const stage = query.state.data?.stage ?? '';
      if (ACTIVE_DELIVERY_STAGES.has(stage) || runMatching.isPending || matchingInFlight) {
        void queryClient.invalidateQueries({ queryKey: queryKeys.jobs.all });
        void queryClient.invalidateQueries({ queryKey: queryKeys.discovery.all });
        return 3000;
      }
      return false;
    },
  });

  const isMatchingActive =
    runMatching.isPending
    || matchingInFlight
    || ACTIVE_DELIVERY_STAGES.has(deliveryStatus?.stage ?? '');

  useEffect(() => {
    const stage = deliveryStatus?.stage ?? '';
    if (!matchingInFlight) return;
    if (stage === 'ready' || stage === 'ready_partial' || stage === 'failed' || stage === 'idle') {
      setMatchingInFlight(false);
    }
  }, [deliveryStatus?.stage, matchingInFlight]);

  const matchesError =
    fetchError
    ?? (matchesQueryError && jobsFromPipeline.length === 0 ? 'Could not load your matches right now.' : null);

  const handleFetchJobs = async () => {
    setFetchError(null);
    if (pipelineTotal === 0) {
      pipelineAbortRef.current?.abort();
      const controller = new AbortController();
      pipelineAbortRef.current = controller;
      setMatchingInFlight(true);
      try {
        await fetchJobsOrchestrated(5, undefined, controller.signal);
        await refetchJobs();
        toast.success('Job search complete - your matches are on the tracker.');
      } catch (err: unknown) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        const msg = getUserFacingErrorMessage(err, 'Could not run job search right now.');
        setFetchError(msg);
        toast.error(msg);
      } finally {
        setMatchingInFlight(false);
      }
      return;
    }
    try {
      const job = await fetchLive.mutateAsync();
      if (job?.userJobId) {
        toast.success('New job found and added to your pipeline');
        setPrependedJob(normalizeJobCard(job));
        await refetchJobs();
      }
    } catch (err: unknown) {
      if (isApiError(err) && err.status === 202) {
        pipelineAbortRef.current?.abort();
        const controller = new AbortController();
        pipelineAbortRef.current = controller;
        setMatchingInFlight(true);
        try {
          await pollPipelineJobSearch(undefined, controller.signal);
          await refetchJobs();
          toast.success('Job search started - your matches are loading.');
        } catch (pollErr: unknown) {
          if (pollErr instanceof DOMException && pollErr.name === 'AbortError') return;
          const msg = getUserFacingErrorMessage(pollErr, 'Could not run job search right now.');
          setFetchError(msg);
          toast.error(msg);
        } finally {
          setMatchingInFlight(false);
        }
        return;
      }
      const msg = getUserFacingErrorMessage(err, 'Could not fetch jobs right now. Please try again later.');
      setFetchError(msg);
      toast.error(msg);
    }
  };

  const clearWelcomeState = useCallback(() => {
    clearWelcomePendingFlag();
    setCelebrateDismissed(true);
    if (window.location.search.includes('welcome')) {
      navigate('/dashboard', { replace: true });
    }
  }, [navigate]);

  const scrollToMatches = useCallback(() => {
    clearWelcomeState();
    matchesRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [clearWelcomeState]);

  const interviews = kanbanStats?.interviews ?? 0;
  const offers = kanbanStats?.offers ?? 0;
  const step = nextStepCopy({
    celebrate: celebrate && !celebrateDismissed,
    matchesLoading,
    matchCount: visibleMatches,
    interviews,
    offers,
    pipelineTotal,
  });

  const showCelebrate = celebrate && !celebrateDismissed;
  /** One in-page Please wait for first load or active matching - GETs no longer drive the global overlay. */
  const showPleaseWait =
    (matchesLoading && jobs.length === 0 && !matchesError)
    || (isMatchingActive && jobs.length === 0 && !matchesLoading);
  const showEmptyMatches = !showPleaseWait && jobs.length === 0 && !matchesError;

  return (
    <div className="bg-background font-body-md text-on-background min-h-screen flex flex-col overflow-x-hidden">
      <PageMeta title={showCelebrate ? "You're all set | NewCareers" : 'Dashboard | NewCareers'} />

      {tourActive && (
        <ProductTour
          steps={HOME_APP_TOUR_STEPS}
          onComplete={finishTour}
          onSkip={finishTour}
        />
      )}

      <main className="flex-grow">
        <div className="app-shell w-full py-8 md:py-10">
          {showCelebrate && (
            <div
              id="dashboard-welcome-banner"
              className="mb-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 rounded-xl border border-outline-variant bg-surface-container-low px-5 py-4"
              role="status"
            >
              <div>
                <p className="font-headline-sm text-headline-sm text-on-surface font-medium">Profile ready</p>
                <p className="text-body-sm text-on-surface-variant mt-1">
                  Your profile is live. Take a quick tour to see where matches, Jobs, and settings live — top matches appear below as matching finishes.
                </p>
              </div>
              <div className="flex items-center gap-3 shrink-0 flex-wrap">
                {!tourDone && (
                  <button
                    type="button"
                    onClick={() => setTourActive(true)}
                    className="inline-flex items-center justify-center h-9 px-4 rounded-lg bg-primary text-on-primary font-label-md text-label-md transition-colors hover:opacity-90"
                  >
                    Take a quick tour
                  </button>
                )}
                <button
                  type="button"
                  onClick={scrollToMatches}
                  className="inline-flex items-center justify-center h-9 px-4 rounded-lg border border-outline-variant bg-surface-container-lowest text-on-surface font-label-md text-label-md transition-colors hover:bg-surface-container-high"
                >
                  View matches
                </button>
                <button
                  type="button"
                  onClick={clearWelcomeState}
                  className="inline-flex items-center justify-center h-9 px-3 rounded-lg text-on-surface-variant font-label-md text-label-md transition-colors hover:bg-surface-container-high"
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}

          <header className="mb-10 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
            <div>
              <h1 className="font-headline-md text-headline-md text-on-surface font-medium tracking-tight">
                Dashboard
              </h1>
              <p className="text-body-sm text-on-surface-variant mt-2 max-w-xl">
                {step.title !== 'Dashboard' ? `${step.title}. ${step.detail}` : step.detail}
              </p>
            </div>
            {step.actionLabel && step.actionTo && (
              step.actionTo.startsWith('#') ? (
                <button
                  type="button"
                  onClick={scrollToMatches}
                  className="inline-flex items-center justify-center h-9 px-4 rounded-lg border border-outline-variant bg-surface-container-lowest text-on-surface font-label-md text-label-md transition-colors hover:bg-surface-container-low shrink-0"
                >
                  {step.actionLabel}
                </button>
              ) : (
                <Link
                  to={step.actionTo}
                  className="inline-flex items-center justify-center h-9 px-4 rounded-lg border border-outline-variant bg-surface-container-lowest text-on-surface font-label-md text-label-md transition-colors hover:bg-surface-container-low shrink-0"
                >
                  {step.actionLabel}
                </Link>
              )
            )}
          </header>

          {(interviews > 0 || offers > 0) && !showPleaseWait && (
            <div className="mb-8 rounded-xl border border-outline-variant bg-surface-container-lowest px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <p className="text-body-sm text-on-surface">
                {offers > 0 && (
                  <span className="tabular-nums">
                    <span className="text-primary font-medium">{offers}</span>
                    {' '}offer{offers === 1 ? '' : 's'}
                  </span>
                )}
                {offers > 0 && interviews > 0 && <span className="text-on-surface-variant"> · </span>}
                {interviews > 0 && (
                  <span className="tabular-nums">
                    <span className="text-primary font-medium">{interviews}</span>
                    {' '}interview{interviews === 1 ? '' : 's'}
                  </span>
                )}
                <span className="text-on-surface-variant"> needing attention</span>
              </p>
              <Link
                to="/jobs"
                className="text-primary font-label-md text-label-md hover:underline shrink-0"
              >
                Review on Jobs
              </Link>
            </div>
          )}

          {/* Keep #top-matches mounted so the post-signup tour can spotlight it while matching loads. */}
          <div ref={matchesRef} id="top-matches" className="mb-12 scroll-mt-24">
            {showPleaseWait ? (
              <AppLoader layout="block" />
            ) : (
              <>
                <div className="flex items-center justify-between gap-4 mb-6">
                  <h2 className="font-headline-sm text-headline-sm text-on-surface font-medium">Top matches</h2>
                  <div className="flex items-center gap-4">
                    <button
                      type="button"
                      onClick={() => void refetchJobs()}
                      disabled={matchesLoading || matchesFetching || isMatchingActive}
                      className="inline-flex items-center gap-2 text-on-surface-variant font-label-md text-label-md hover:text-primary disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                      title="Refresh matches"
                    >
                      {matchesFetching && !matchesLoading ? <AppLoader layout="inline" size="sm" /> : null}
                      Refresh
                    </button>
                    <Link to="/jobs" className="text-primary font-label-md text-label-md hover:underline">
                      View all
                    </Link>
                  </div>
                </div>

                {matchesError && (
                  <p
                    className="text-body-sm text-on-error-container bg-error-container border border-outline-variant rounded-lg px-3 py-2 mb-4"
                    role="alert"
                  >
                    {matchesError}
                  </p>
                )}

                {showEmptyMatches && (
                  <div className="rounded-xl border border-dashed border-outline-variant bg-surface-container-low p-6 mb-4 text-center">
                    <p className="font-body-md text-on-surface-variant mb-4">
                      {emptyMatchesMessage(
                        deliveryStatus,
                        visibleMatches,
                        pipelineTotal,
                        profile?.minMatchPercent ?? 70,
                      )}
                    </p>
                    {pipelineTotal > 0 && visibleMatches === 0 && (
                      <Link
                        to="/account"
                        className="inline-flex items-center gap-2 h-9 px-4 rounded-lg border border-outline-variant text-on-surface font-label-md text-label-md hover:bg-surface-container-high mb-3 me-2"
                      >
                        Adjust match threshold
                      </Link>
                    )}
                    {visibleMatches > 0 && (
                      <Link
                        to="/jobs"
                        className="inline-flex items-center gap-2 h-9 px-4 rounded-lg border border-outline-variant text-on-surface font-label-md text-label-md hover:bg-surface-container-high mb-3"
                      >
                        Open job tracker
                      </Link>
                    )}
                    {pipelineTotal === 0 && (
                      <button
                        type="button"
                        onClick={() => void runMatching.mutate()}
                        disabled={isMatchingActive}
                        className="inline-flex items-center gap-2 h-9 px-4 rounded-lg border border-outline-variant text-on-surface font-label-md text-label-md hover:bg-surface-container-high mb-3 me-2 disabled:opacity-50"
                      >
                        Run job matching
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleFetchJobs}
                      disabled={fetchLive.isPending || isMatchingActive}
                      className="inline-flex items-center gap-2 h-9 px-4 rounded-lg bg-primary text-on-primary font-label-md text-label-md hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed transition-opacity"
                    >
                      {fetchLive.isPending ? 'Finding jobs…' : 'Find jobs now'}
                    </button>
                  </div>
                )}

                {jobs.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {jobs.map((job) => (
                      <TopMatchCard key={job.userJobId} job={job} />
                    ))}
                  </div>
                )}
              </>
            )}
          </div>

          {!showPleaseWait && beforeFastTrack}

          {/* Tour target: empty shell while loading so the step still has a rect. */}
          <div id="dashboard-analytics" className={showPleaseWait ? 'min-h-[120px]' : undefined}>
            {!showPleaseWait && <DashboardUserAnalytics />}
          </div>
        </div>
      </main>
    </div>
  );
}
