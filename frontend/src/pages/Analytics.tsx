import React, { useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { PageMeta } from '@/components/PageMeta';
import { AppLoader } from '@/components/ui/AppLoader';
import type { TimeSeriesPoint } from '@/services/analyticsApi';
import { useJobsList, useJobsStats, useAnalyticsTimeSeries } from '@/hooks/queries';
import { queryKeys } from '@/lib/queryKeys';
import type { JobCard, Stats } from '@/types';
import {
  TrendingUp, Target, MessageSquare, Award,
  BarChart2, RefreshCw, ChevronRight,
} from 'lucide-react';
import { IrishPermitIntelligenceSection } from '@/components/permit-analytics/IrishPermitIntelligenceSection';

// ── Types ──────────────────────────────────────────────────────────────────────
interface DailyPoint { date: string; applications: number; responses: number; }
interface FunnelStage { label: string; count: number; color: string; }
interface AnalyticsData {
  stats: Stats;
  dailySeries: DailyPoint[];
  topSources: { name: string; count: number }[];
  topRoles: { title: string; count: number; avgMatch: number }[];
}

const EMPTY_STATS: Stats = { total: 0, applied: 0, interviews: 0, offers: 0, avgMatch: 0 };

// ── Helpers ────────────────────────────────────────────────────────────────────

function formatChartDate(input: string): string {
  const parsed = new Date(input);
  if (Number.isNaN(parsed.getTime())) return input;
  return parsed.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
}

function buildTrendSeries(points: TimeSeriesPoint[]): DailyPoint[] {
  return points.map(point => ({
    date: formatChartDate(point.week),
    applications: point.applications,
    responses: 0,
  }));
}

function buildTrendSeriesFromJobs(jobs: JobCard[]): DailyPoint[] {
  const counts = new Map<string, number>();
  for (const job of jobs) {
    const rawDate = job.deliveredAt ?? job.postedAt;
    if (!rawDate) continue;
    const parsed = new Date(rawDate);
    if (Number.isNaN(parsed.getTime())) continue;
    const key = parsed.toISOString().slice(0, 10);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  return Array.from({ length: 14 }, (_, index) => {
    const date = new Date();
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() - (13 - index));
    const key = date.toISOString().slice(0, 10);
    return {
      date: formatChartDate(key),
      applications: counts.get(key) ?? 0,
      responses: 0,
    };
  });
}

function buildTopSources(jobs: JobCard[]): AnalyticsData['topSources'] {
  const counts = new Map<string, number>();
  for (const job of jobs) {
    const source = job.sourceName?.trim() || 'Unknown';
    counts.set(source, (counts.get(source) ?? 0) + 1);
  }

  return Array.from(counts.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((left, right) => right.count - left.count || left.name.localeCompare(right.name))
    .slice(0, 5);
}

function buildTopRoles(jobs: JobCard[]): AnalyticsData['topRoles'] {
  const totals = new Map<string, { count: number; matchTotal: number; matchCount: number }>();
  for (const job of jobs) {
    const title = job.title?.trim();
    if (!title) continue;
    const current = totals.get(title) ?? { count: 0, matchTotal: 0, matchCount: 0 };
    current.count += 1;
    if (typeof job.matchPercent === 'number') {
      current.matchTotal += job.matchPercent;
      current.matchCount += 1;
    }
    totals.set(title, current);
  }

  return Array.from(totals.entries())
    .map(([title, summary]) => ({
      title,
      count: summary.count,
      avgMatch: summary.matchCount > 0 ? Math.round(summary.matchTotal / summary.matchCount) : 0,
    }))
    .sort((left, right) => right.count - left.count || right.avgMatch - left.avgMatch || left.title.localeCompare(right.title))
    .slice(0, 5);
}

function deriveStatsFromJobs(jobs: JobCard[]): Stats {
  const total = jobs.length;
  const applied = jobs.filter(job => !['Discovered', 'Saved'].includes(job.kanbanColumn)).length;
  const interviews = jobs.filter(job => ['Interview', 'Offer'].includes(job.kanbanColumn)).length;
  const offers = jobs.filter(job => job.kanbanColumn === 'Offer').length;
  const matchedJobs = jobs.filter(job => typeof job.matchPercent === 'number');
  const avgMatch = matchedJobs.length > 0
    ? Math.round(matchedJobs.reduce((sum, job) => sum + (job.matchPercent ?? 0), 0) / matchedJobs.length)
    : 0;

  return { total, applied, interviews, offers, avgMatch };
}

// ── Mini bar chart (pure CSS) ──────────────────────────────────────────────────
const MiniBarChart: React.FC<{ data: DailyPoint[] }> = ({ data }) => {
  const maxVal = Math.max(...data.map(d => d.applications), 1);
  return (
    <div className="flex items-end gap-1 h-24 w-full">
      {data.map((d, i) => (
        <div key={i} className="flex flex-col items-center gap-0.5 flex-1 group relative">
          <div
            className="w-full bg-primary/80 rounded-t-sm transition-all group-hover:bg-primary"
            style={{ height: `${(d.applications / maxVal) * 80}px`, minHeight: d.applications > 0 ? 4 : 0 }}
          />
          {d.responses > 0 && (
            <div
              className="absolute bottom-0 w-full bg-emerald-400/60 rounded-t-sm"
              style={{ height: `${(d.responses / maxVal) * 80}px`, minHeight: 3 }}
            />
          )}
          {/* Tooltip */}
          <div className="absolute bottom-full mb-1.5 hidden group-hover:block z-10 pointer-events-none">
            <div className="bg-surface-container-highest text-on-surface border border-outline-variant text-[10px] px-2 py-1 rounded-lg whitespace-nowrap shadow-xl">
              {d.date}: {d.applications} apps{d.responses > 0 ? `, ${d.responses} replies` : ''}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};

// ── Funnel bar ─────────────────────────────────────────────────────────────────
const FunnelBar: React.FC<{ stage: FunnelStage; max: number }> = ({ stage, max }) => (
  <div className="space-y-1">
    <div className="flex items-center justify-between text-xs">
      <span className="text-on-surface-variant font-medium">{stage.label}</span>
      <span className="font-bold text-on-surface">{stage.count}</span>
    </div>
    <div className="h-2.5 bg-surface-container rounded-full overflow-hidden">
      <div
        className={`h-full rounded-full transition-all ${stage.color}`}
        style={{ width: `${Math.max((stage.count / max) * 100, stage.count > 0 ? 3 : 0)}%` }}
      />
    </div>
  </div>
);

// ── Stat card ──────────────────────────────────────────────────────────────────
const StatCard: React.FC<{ label: string; value: string | number; icon: React.ReactNode; sub?: string; accent?: string }> = ({
  label, value, icon, sub, accent = 'bg-primary-container text-on-primary-container',
}) => (
  <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-5">
    <div className="flex items-start justify-between">
      <div>
        <p className="text-xs text-on-surface-variant font-medium mb-1">{label}</p>
        <p className="text-2xl font-bold text-on-surface">{value}</p>
        {sub && <p className="text-xs text-on-surface-variant mt-1">{sub}</p>}
      </div>
      <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${accent}`}>{icon}</div>
    </div>
  </div>
);

// ── Main page ──────────────────────────────────────────────────────────────────
const AnalyticsPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);

  const {
    data: jobsData,
    isLoading: jobsLoading,
    isError: jobsError,
    isFetching: jobsFetching,
    refetch: refetchJobs,
  } = useJobsList();
  const {
    data: statsFromApi,
    isLoading: statsLoading,
    isError: statsError,
    isFetching: statsFetching,
    refetch: refetchStats,
  } = useJobsStats();
  const {
    data: trendPoints,
    isLoading: trendLoading,
    isFetching: trendFetching,
    refetch: refetchTrend,
  } = useAnalyticsTimeSeries(8);

  const jobs = jobsData?.items ?? [];
  const initialLoading =
    (jobsLoading && !jobsError) || (statsLoading && !statsError) || trendLoading;
  const loadFailed = (jobsError || statsError) && !jobs.length && !statsFromApi;

  const data = useMemo((): AnalyticsData | null => {
    if (initialLoading) return null;
    if (loadFailed) return null;
    const stats: Stats = statsFromApi ?? (jobs.length > 0 ? deriveStatsFromJobs(jobs) : EMPTY_STATS);

    return {
      stats,
      dailySeries: trendPoints && trendPoints.length > 0
        ? buildTrendSeries(trendPoints)
        : buildTrendSeriesFromJobs(jobs),
      topSources: buildTopSources(jobs),
      topRoles: buildTopRoles(jobs),
    };
  }, [initialLoading, loadFailed, statsFromApi, jobs, trendPoints]);

  const refresh = async () => {
    setRefreshing(true);
    try {
      await Promise.all([refetchJobs(), refetchStats(), refetchTrend()]);
    } catch {
      toast.error('Failed to load analytics.');
    } finally {
      setRefreshing(false);
    }
  };

  if (initialLoading) return <AppLoader layout="block" label="Loading analytics..." />;

  if (!data) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] gap-3 text-on-surface-variant text-sm">
        <p>Analytics are unavailable right now.</p>
        <button
          type="button"
          onClick={() => void refresh()}
          disabled={refreshing || jobsFetching || statsFetching || trendFetching}
          className="px-3 py-2 border border-outline-variant rounded-lg text-sm text-on-surface hover:bg-surface-container-low disabled:opacity-50"
        >
          {refreshing ? 'Retrying…' : 'Retry'}
        </button>
      </div>
    );
  }

  const s = data.stats;
  const responseRate = s.applied > 0 ? Math.round((s.interviews / s.applied) * 100) : 0;
  const offerRate    = s.applied > 0 ? Math.round((s.offers / s.applied) * 100) : 0;
  const hasResponses = data.dailySeries.some(point => point.responses > 0);

  const funnel: FunnelStage[] = [
    { label: 'Jobs Discovered', count: s.total,      color: 'bg-gray-400' },
    { label: 'Applied',         count: s.applied,    color: 'bg-indigo-400' },
    { label: 'Interviews',      count: s.interviews, color: 'bg-blue-500' },
    { label: 'Offers',          count: s.offers,     color: 'bg-emerald-500' },
  ];

  return (
    <>
      <PageMeta title="Analytics" />
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">

        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold text-on-surface">Analytics</h1>
            <p className="text-sm text-on-surface-variant mt-1">Your job search performance at a glance.</p>
          </div>
          <button
            onClick={() => void refresh()}
            disabled={refreshing}
            className="flex items-center gap-2 px-3 py-2 border border-outline-variant rounded-lg text-sm text-on-surface-variant hover:bg-surface-container-low transition-colors disabled:opacity-50"
          >
            {refreshing ? <AppLoader layout="inline" size="sm" /> : <RefreshCw size={14} />}
            Refresh
          </button>
        </div>

        {/* KPI grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard label="Jobs Tracked"  value={s.total}          icon={<BarChart2 size={17} />}    sub="all time" />
          <StatCard label="Applications"  value={s.applied}        icon={<Target size={17} />}       sub="submitted" accent="bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300" />
          <StatCard label="Interviews"    value={s.interviews}     icon={<MessageSquare size={17} />} sub={`${responseRate}% response rate`} accent="bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300" />
          <StatCard label="Avg Match"     value={`${s.avgMatch}%`} icon={<TrendingUp size={17} />}   sub="profile fit" accent="bg-violet-50 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300" />
        </div>

        {/* Applications trend */}
        <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-on-surface">Application Trend</h2>
            <div className="flex items-center gap-3 text-[11px] text-on-surface-variant">
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-indigo-400 inline-block" /> Applications</span>
              {hasResponses && <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-emerald-400/60 inline-block" /> Responses</span>}
            </div>
          </div>
          <MiniBarChart data={data.dailySeries} />
          <div className="flex justify-between mt-1">
            <span className="text-[10px] text-on-surface-variant">{data.dailySeries[0]?.date}</span>
            <span className="text-[10px] text-on-surface-variant">{data.dailySeries[data.dailySeries.length - 1]?.date}</span>
          </div>
        </div>

        {/* Funnel + Sources grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">

          {/* Application funnel */}
          <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-5">
            <h2 className="text-sm font-semibold text-on-surface mb-4">Application Funnel</h2>
            <div className="space-y-3">
              {funnel.map(f => <FunnelBar key={f.label} stage={f} max={s.total} />)}
            </div>
            <div className="mt-4 pt-4 border-t border-outline-variant flex items-center justify-between text-xs">
              <span className="text-on-surface-variant">Offer rate</span>
              <span className={`font-bold ${offerRate > 5 ? 'text-emerald-600' : 'text-on-surface'}`}>{offerRate}%</span>
            </div>
          </div>

          {/* Top sources */}
          <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-5">
            <h2 className="text-sm font-semibold text-on-surface mb-4">Top Job Sources</h2>
            <div className="space-y-3">
              {data.topSources.length === 0 && (
                <p className="text-sm text-on-surface-variant">No tracked job sources yet.</p>
              )}
              {data.topSources.map((src, i) => {
                const maxC = data.topSources[0]?.count ?? 0;
                return (
                  <div key={i} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-on-surface-variant font-medium">{src.name}</span>
                      <span className="font-bold text-on-surface">{src.count}</span>
                    </div>
                    <div className="h-2 bg-surface-container rounded-full overflow-hidden">
                      <div className="h-full bg-indigo-400 rounded-full" style={{ width: `${maxC > 0 ? (src.count / maxC) * 100 : 0}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Top role types */}
        <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-5">
          <h2 className="text-sm font-semibold text-on-surface mb-4">Top Role Titles</h2>
          <div className="divide-y divide-outline-variant">
            {data.topRoles.length === 0 && (
              <p className="py-3 text-sm text-on-surface-variant">No tracked role data yet.</p>
            )}
            {data.topRoles.map((r, i) => (
              <div key={i} className="flex items-center justify-between py-3">
                <div className="flex items-center gap-3">
                  <span className="text-xs font-bold text-on-surface-variant w-4">{i + 1}</span>
                  <span className="text-sm font-medium text-on-surface">{r.title}</span>
                </div>
                <div className="flex items-center gap-4 text-xs text-on-surface-variant">
                  <span>{r.count} jobs</span>
                  <span className={`font-bold ${ r.avgMatch >= 80 ? 'text-emerald-600' : r.avgMatch >= 65 ? 'text-yellow-600' : 'text-on-surface-variant'}`}>{r.avgMatch}% match</span>
                  <ChevronRight size={14} className="text-gray-300" />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Achievement banner */}
        {s.offers > 0 && (
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex items-center gap-3">
            <Award size={20} className="text-emerald-600 shrink-0" />
            <div>
              <p className="text-sm font-semibold text-emerald-800">You've received {s.offers} offer{s.offers > 1 ? 's' : ''}! 🎉</p>
              <p className="text-xs text-emerald-600 mt-0.5">That puts you in the top 10% of active job seekers on Landrole.</p>
            </div>
          </div>
        )}

      </div>

      <IrishPermitIntelligenceSection />
    </>
  );
};

export default AnalyticsPage;
