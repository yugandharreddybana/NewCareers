import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import {
  useAnalyticsSummary,
  useAnalyticsTimeSeries,
  useJobsStats,
} from '@/hooks/queries';
import type { TimeSeriesPoint } from '@/types/analytics';

function formatChartDate(input: string): string {
  const parsed = new Date(input);
  if (Number.isNaN(parsed.getTime())) return input;
  return parsed.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
}

function buildTrendSeries(points: TimeSeriesPoint[]) {
  return points.map((point) => ({
    date: formatChartDate(point.week),
    applications: point.applications,
  }));
}

function MiniTrendChart({ data }: { data: { date: string; applications: number }[] }) {
  const maxVal = Math.max(...data.map((d) => d.applications), 1);
  if (data.length === 0) {
    return (
      <p className="text-body-sm text-on-surface-variant py-8 text-center">
        Activity will appear here once you track or apply to jobs.
      </p>
    );
  }
  const lastIdx = data.length - 1;
  return (
    <div className="flex items-end gap-1.5 h-[200px] w-full pt-2">
      {data.map((d, i) => {
        const isLatest = i === lastIdx;
        const height = Math.max((d.applications / maxVal) * 160, d.applications > 0 ? 4 : 0);
        return (
          <div key={`${d.date}-${i}`} className="flex-1 flex flex-col items-center justify-end h-full gap-2 min-w-0">
            <div
              className={`w-full rounded-t-sm min-h-0 ${isLatest ? 'bg-primary' : 'bg-surface-container-highest'}`}
              style={{ height: `${height}px` }}
              title={`${d.date}: ${d.applications}`}
            />
            <span className="text-[11px] leading-4 text-on-surface-variant font-mono tabular-nums truncate w-full text-center">
              {d.date}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function StatTile({
  label,
  value,
  hint,
}: {
  label: string;
  value: string | number;
  hint: string;
}) {
  return (
    <div className="flex flex-col p-5 bg-surface-container-lowest rounded-xl border border-outline-variant">
      <p className="text-body-sm text-on-surface-variant">{label}</p>
      <p className="mt-2 text-[28px] leading-none font-medium text-on-surface tabular-nums">{value}</p>
      <p className="text-body-sm text-on-surface-variant mt-2">{hint}</p>
    </div>
  );
}

/** Compact user job-search analytics for the home dashboard. */
export function DashboardUserAnalytics() {
  const { data: summary, isLoading: summaryLoading } = useAnalyticsSummary();
  const { data: kanbanStats, isLoading: statsLoading } = useJobsStats();
  const { data: trendPoints, isLoading: trendLoading } = useAnalyticsTimeSeries(8);

  const trend = useMemo(
    () => buildTrendSeries(trendPoints ?? []),
    [trendPoints],
  );

  const loading = summaryLoading || statsLoading || trendLoading;
  const s = kanbanStats ?? {
    total: 0,
    applied: 0,
    interviews: 0,
    offers: 0,
    avgMatch: 0,
  };
  const responseRate =
    s.applied > 0 ? Math.round((s.interviews / s.applied) * 100) : 0;
  const skillsRun = summary?.skillsRunThisWeek ?? 0;

  return (
    <section
      className="rounded-xl border border-outline-variant bg-surface-container-low p-6 md:p-8"
      aria-labelledby="dashboard-user-analytics-heading"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <h2
            id="dashboard-user-analytics-heading"
            className="font-headline-sm text-headline-sm text-on-surface font-medium"
          >
            Pipeline this week
          </h2>
          <p className="text-body-sm text-on-surface-variant mt-1">
            Applications, interviews, and match quality at a glance
          </p>
        </div>
        <Link
          to="/analytics"
          className="inline-flex items-center gap-1 text-primary font-label-md text-label-md hover:underline shrink-0"
        >
          Full analytics
          <ChevronRight size={16} strokeWidth={1.5} />
        </Link>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatTile
          label="Jobs tracked"
          value={loading ? '-' : s.total}
          hint="Roles in your pipeline"
        />
        <StatTile
          label="Applications"
          value={loading ? '-' : (summary?.applicationsSubmitted ?? s.applied)}
          hint="Applied, interview, or offer"
        />
        <StatTile
          label="Interviews"
          value={loading ? '-' : s.interviews}
          hint={loading ? 'Response rate vs applications' : `${responseRate}% response rate vs applications`}
        />
        <StatTile
          label="Avg match"
          value={loading ? '-' : `${summary?.avgMatchPercent ?? s.avgMatch}%`}
          hint="Profile fit across pipeline"
        />
      </div>

      <div className="p-5 md:p-6 bg-surface-container-lowest rounded-xl border border-outline-variant">
        <div className="flex items-baseline justify-between gap-4 mb-2">
          <h3 className="font-label-md text-label-md text-on-surface font-medium">
            Weekly applications
          </h3>
          {skillsRun > 0 && !loading && (
            <p className="text-body-sm text-on-surface-variant tabular-nums">
              {skillsRun} skill{skillsRun === 1 ? '' : 's'} run this week
            </p>
          )}
        </div>
        {loading ? (
          <p className="text-body-sm text-on-surface-variant py-8 text-center">
            Chart updates when activity loads
          </p>
        ) : (
          <MiniTrendChart data={trend} />
        )}
      </div>
    </section>
  );
}
