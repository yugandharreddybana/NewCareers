import { useEffect, useRef, useState } from 'react';
import { Download, Zap } from 'lucide-react';
import toast from 'react-hot-toast';
import { AppLoader } from '@/components/ui/AppLoader';
import { skillsApi } from '../../services/skillsApi';
import { getUserFacingErrorMessage } from '@/lib/userFacingError';
import { queryClient } from '@/lib/queryClient';
import { queryKeys } from '@/lib/queryKeys';
import { SUBSCRIPTION_QUERY_KEY } from '@/lib/subscriptionUtils';
import type { RunAllSkillsBatchStatus, RunAllSkillsResponse, SkillRunResponse } from '../../types/skills';

const POLL_INTERVAL_MS = 3_000;

interface Props {
  userJobId: string;
  /** Entitled job-scoped skill count for this job (used before the first poll). */
  expectedTotal?: number;
  onComplete?: (results: RunAllSkillsResponse) => void;
}

/**
 * Button that runs all entitled job-scoped skills for a job in one click.
 * Shows live progress count and a Download All PDF button on completion.
 */
export function RunAllSkillsButton({ userJobId, expectedTotal = 0, onComplete }: Props) {
  const [status, setStatus] = useState<'idle' | 'starting' | 'running' | 'done' | 'error'>('idle');
  const [batch, setBatch] = useState<RunAllSkillsBatchStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);
  const pollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearPollTimer = () => {
    if (pollTimerRef.current) {
      clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  };

  useEffect(() => clearPollTimer, []);

  const toLegacyRunAllResponse = (nextBatch: RunAllSkillsBatchStatus): RunAllSkillsResponse => {
    const skillResponses = Object.values(nextBatch.results);
    const succeeded = skillResponses.filter((response): response is SkillRunResponse => response.type === 'RESULT').length;
    const pendingAnswers = skillResponses.filter(response => response.type === 'QUESTION').length;
    const failed = Math.max(0, nextBatch.total - succeeded - pendingAnswers);

    return {
      total: nextBatch.total,
      succeeded,
      failed,
      pendingAnswers,
      results: nextBatch.results,
    };
  };

  const pollBatchStatus = async (batchId: string) => {
    try {
      const nextBatch = await skillsApi.getRunAllStatus(batchId);
      setBatch(nextBatch);

      if (nextBatch.status === 'completed') {
        clearPollTimer();
        const summary = toLegacyRunAllResponse(nextBatch);
        if (nextBatch.total > 0 && summary.succeeded === 0 && summary.pendingAnswers === 0) {
          setStatus('error');
          setError('Run All failed to complete any skills. Please try again.');
          return;
        }
        setStatus('done');
        if (summary.succeeded > 0) {
          void queryClient.invalidateQueries({ queryKey: queryKeys.usage.limits() });
          void queryClient.invalidateQueries({ queryKey: SUBSCRIPTION_QUERY_KEY });
        }
        onComplete?.(summary);
        return;
      }

      if (nextBatch.status === 'failed') {
        clearPollTimer();
        setStatus('error');
        setError('Run All stopped before it finished. Please try again.');
        return;
      }

      pollTimerRef.current = setTimeout(() => {
        void pollBatchStatus(batchId);
      }, POLL_INTERVAL_MS);
    } catch (err: unknown) {
      clearPollTimer();
      setError(getUserFacingErrorMessage(err, 'Run All status could not be refreshed. Please try again.'));
      setStatus('error');
    }
  };

  const handleRunAll = async () => {
    clearPollTimer();
    setStatus('starting');
    setError(null);
    setBatch(null);
    try {
      const nextBatch = await skillsApi.runAllAsync(userJobId);
      setBatch(nextBatch);

      if (nextBatch.status === 'completed') {
        const summary = toLegacyRunAllResponse(nextBatch);
        if (nextBatch.total > 0 && summary.succeeded === 0 && summary.pendingAnswers === 0) {
          setStatus('error');
          setError('Run All failed to complete any skills. Please try again.');
          return;
        }
        setStatus('done');
        if (summary.succeeded > 0) {
          void queryClient.invalidateQueries({ queryKey: queryKeys.usage.limits() });
          void queryClient.invalidateQueries({ queryKey: SUBSCRIPTION_QUERY_KEY });
        }
        onComplete?.(summary);
        return;
      }

      setStatus('running');
      pollTimerRef.current = setTimeout(() => {
        void pollBatchStatus(nextBatch.id);
      }, POLL_INTERVAL_MS);
    } catch (err: unknown) {
      setError(getUserFacingErrorMessage(err, 'Run All could not be started. Please try again.'));
      setStatus('error');
    }
  };

  const handleDownloadAll = async () => {
    setDownloading(true);
    try {
      await skillsApi.downloadAllPdf(userJobId);
    } catch {
      toast.error('Could not generate the combined PDF. Please try again.');
    } finally {
      setDownloading(false);
    }
  };

  const processedCount = batch?.completed ?? 0;
  const totalCount = batch?.total ?? (expectedTotal > 0 ? expectedTotal : processedCount);

  return (
    <div className="flex items-center gap-3 flex-wrap">
      {/* Run All button */}
      {status !== 'done' && (
        <button
          type="button"
          onClick={handleRunAll}
          disabled={status === 'running' || status === 'starting'}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-brand-500 hover:bg-brand-600 rounded-lg disabled:opacity-60 transition-colors shadow-sm"
        >
          {status === 'running' || status === 'starting' ? (
            <AppLoader
              layout="inline"
              size="sm"
              label={status === 'starting' ? 'Starting batch...' : 'Running all skills...'}
            />
          ) : (
            <>
              <Zap className="h-4 w-4" />
              Run All Skills
            </>
          )}
        </button>
      )}

      {/* Progress indicator */}
      {(status === 'running' || status === 'starting') && (
        <span className="text-sm text-on-surface-variant dark:text-on-surface-variant">
          {status === 'starting'
            ? 'Preparing your skill batch...'
            : `Running skills in the background... ${processedCount}/${totalCount} finished`}
        </span>
      )}

      {/* Done state */}
      {status === 'done' && batch && (
        <>
          <div className="flex items-center gap-2 text-sm">
            <span className="text-green-600 dark:text-green-400 font-medium">
              ✓ Background run finished. {batch.completed}/{batch.total} skills processed.
            </span>
            <span className="text-on-surface-variant dark:text-on-surface-variant">
              Review the individual skill panels for detailed results and any follow-up questions.
            </span>
          </div>

          {/* Download All PDF */}
          <button
            type="button"
            onClick={handleDownloadAll}
            disabled={downloading}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950 hover:bg-indigo-100 dark:hover:bg-indigo-900 rounded-lg border border-indigo-200 dark:border-indigo-800 disabled:opacity-60 transition-colors"
          >
            {downloading ? (
              <>
                <AppLoader layout="inline" size="sm" />
                Generating PDF...
              </>
            ) : (
              <>
                <Download className="h-4 w-4" />
                Download All PDF
              </>
            )}
          </button>

          {/* Re-run option */}
          <button
            type="button"
            onClick={handleRunAll}
            className="text-xs text-on-surface-variant hover:text-on-surface-variant dark:hover:text-gray-200 underline"
          >
            Re-run all
          </button>
        </>
      )}

      {/* Error state */}
      {status === 'error' && (
        <>
          <span className="text-sm text-red-500">{error}</span>
          <button
            type="button"
            onClick={handleRunAll}
            className="text-sm text-indigo-600 hover:underline"
          >
            Retry
          </button>
        </>
      )}
    </div>
  );
}

export default RunAllSkillsButton;
