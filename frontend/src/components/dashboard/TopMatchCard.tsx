/**
 * Top match card - match % is the signature accent figure.
 */
import { memo, useCallback, useState, type MouseEvent } from 'react';
import { Link } from 'react-router-dom';
import type { JobCard } from '@/types';
import { JobSourceBadge } from '@/components/ui/JobSourceBadge';
import { kanbanApi } from '@/services/api';
import toast from 'react-hot-toast';

function companyInitials(company: string): string {
  return company
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(w => w[0]?.toUpperCase() ?? '')
    .join('');
}

function formatSalary(job: JobCard): string {
  const sym = job.currency === 'GBP' ? '£' : job.currency === 'USD' ? '$' : '€';
  const fmt = (n?: number) => (n != null ? `${sym}${Math.round(n / 1_000)}k` : '');
  if (job.salaryMin != null && job.salaryMax != null) return `${fmt(job.salaryMin)} - ${fmt(job.salaryMax)}`;
  if (job.salaryMin != null) return `from ${fmt(job.salaryMin)}`;
  if (job.salaryMax != null) return `up to ${fmt(job.salaryMax)}`;
  return 'Salary on request';
}

type Props = {
  job: JobCard;
  /** @deprecated kept for call-site compatibility; unused */
  animationDelay?: string;
  onSaved?: () => void;
};

export const TopMatchCard = memo(function TopMatchCard({
  job,
  onSaved,
}: Props) {
  const [bookmarked, setBookmarked] = useState(job.kanbanColumn === 'Saved');
  const match = job.matchPercent ?? 0;

  const toggleBookmark = useCallback(
    async (e: MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const next = bookmarked ? 'Discovered' : 'Saved';
      setBookmarked(prev => !prev);
      try {
        await kanbanApi.patch(job.userJobId, { kanbanColumn: next });
        onSaved?.();
      } catch {
        setBookmarked(prev => !prev);
        toast.error('Could not update saved jobs');
      }
    },
    [bookmarked, job.userJobId, onSaved],
  );

  return (
    <Link
      to={`/jobs/${job.userJobId}`}
      className="block h-full min-w-0 w-full overflow-hidden bg-surface-container-lowest border border-outline-variant p-5 rounded-xl transition-colors hover:bg-surface-container-low group"
    >
      <div className="flex justify-between items-start gap-3 mb-4">
        <div className="h-10 w-10 rounded-lg flex items-center justify-center font-label-md text-label-md bg-surface-container-high text-on-surface-variant shrink-0">
          {companyInitials(job.company)}
        </div>
        <span className="font-mono text-[22px] leading-none font-medium text-primary tabular-nums shrink-0">
          {match}%
        </span>
      </div>

      <h3 className="text-[15px] leading-5 font-medium mb-1 text-on-surface line-clamp-2 group-hover:text-primary transition-colors">
        {job.title}
      </h3>
      <p className="text-on-surface-variant text-body-sm mb-3 truncate">
        {job.company}
        {job.location ? ` · ${job.location}` : ''}
      </p>
      {job.sourceName ? (
        <div className="mb-4">
          <JobSourceBadge name={job.sourceName} />
        </div>
      ) : null}

      <div className="flex items-center justify-between pt-4 border-t border-outline-variant">
        <span className="text-body-sm text-on-surface tabular-nums">{formatSalary(job)}</span>
        <button
          type="button"
          onClick={toggleBookmark}
          className="p-1 rounded-md text-on-surface-variant hover:text-primary hover:bg-surface-container-high transition-colors"
          aria-label={bookmarked ? 'Remove bookmark' : 'Save job'}
        >
          <span
            className="material-symbols-outlined text-[20px]"
            style={{ fontVariationSettings: bookmarked ? "'FILL' 1" : "'FILL' 0" }}
          >
            bookmark
          </span>
        </button>
      </div>
    </Link>
  );
});
