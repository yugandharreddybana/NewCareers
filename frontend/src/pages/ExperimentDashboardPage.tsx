import { useEffect, useState } from 'react';
import { PageMeta } from '@/components/PageMeta';
import { AppLoader } from '@/components/ui/AppLoader';
import { experimentsApi, type Experiment, type ExperimentResults } from '@/services/experimentsApi';
import toast from 'react-hot-toast';
import { FlaskConical, Play, Pause, CheckCircle, BarChart2, Users } from 'lucide-react';

const STATUS_STYLES: Record<Experiment['status'], { badge: string; icon: React.ReactNode }> = {
  draft:     { badge: 'bg-surface-container text-on-surface-variant',    icon: <FlaskConical size={11} /> },
  active:    { badge: 'bg-emerald-100 text-emerald-700', icon: <Play size={11} /> },
  paused:    { badge: 'bg-amber-100 text-amber-600',    icon: <Pause size={11} /> },
  completed: { badge: 'bg-surface-container text-on-surface-variant',      icon: <CheckCircle size={11} /> },
};

const ResultsCard: React.FC<{ result: ExperimentResults }> = ({ result }) => {
  const counts = result.assignmentCounts ?? {};
  const names = result.variants?.length ? result.variants : Object.keys(counts);
  const maxCount = Math.max(...names.map(name => counts[name] ?? 0), 1);
  return (
    <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-5 space-y-4">
      <div>
        <p className="text-sm font-semibold text-on-surface">{result.name}</p>
        <p className="text-xs font-mono text-on-surface-variant">{result.key}</p>
      </div>
      <div className="space-y-3">
        {names.map(name => {
          const count = counts[name] ?? 0;
          return (
            <div key={name} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-on-surface capitalize">{name.replaceAll('_', ' ')}</span>
                <span className="flex items-center gap-1 text-on-surface-variant"><Users size={10} /> {count.toLocaleString()}</span>
              </div>
              <div className="h-2.5 bg-surface-container rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full bg-indigo-300"
                  style={{ width: `${(count / maxCount) * 100}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

const ExperimentDashboardPage: React.FC = () => {
  const [experiments, setExperiments] = useState<Experiment[]>([]);
  const [results, setResults]         = useState<ExperimentResults[]>([]);
  const [loading, setLoading]         = useState(true);
  const [toggling, setToggling]       = useState<string | null>(null);
  const [tab, setTab]                 = useState<'experiments' | 'results'>('experiments');

  useEffect(() => {
    const load = async () => {
      try {
        const res = await experimentsApi.getAdminResults();
        setResults(res);
        setExperiments(res.map(r => ({
          id: r.id,
          key: r.key,
          name: r.name,
          status: r.status,
          variants: r.variants ?? [],
          trafficPct: r.trafficPct,
          createdAt: r.createdAt,
        })));
      } finally { setLoading(false); }
    };
    load();
  }, []);

  const handleToggle = async (id: string) => {
    setToggling(id);
    try {
      const current = experiments.find(e => e.id === id);
      const next = current?.status === 'active' ? 'paused' : 'active';
      const updated = await experimentsApi.toggleStatus(id, next);
      setExperiments(prev => prev.map(e => e.id === id ? { ...e, ...updated, variants: updated.variants ?? e.variants } : e));
      toast.success('Experiment status updated.');
    } catch { toast.error('Failed to toggle experiment.'); }
    finally { setToggling(null); }
  };

  if (loading) return <AppLoader layout="block" />;

  const activeCount = experiments.filter(e => e.status === 'active').length;

  return (
    <>
      <PageMeta title="Experiments - NewCareers" />
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">

        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-2xl font-semibold text-on-surface">Experiment Dashboard</h1>
            <p className="text-sm text-on-surface-variant mt-1">A/B test management and conversion results. <span className="text-amber-600 font-medium">Admin only.</span></p>
          </div>
          <span className="px-3 py-1.5 bg-amber-100 text-amber-700 text-xs font-bold rounded-lg">{activeCount} active</span>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-3 gap-4">
          {[
            { label: 'Total Experiments', value: experiments.length, icon: <FlaskConical size={15} /> },
            { label: 'Active',            value: activeCount,        icon: <Play size={15} /> },
            { label: 'With Results',      value: results.length,     icon: <BarChart2 size={15} /> },
          ].map(s => (
            <div key={s.label} className="bg-surface-container-lowest border border-outline-variant rounded-xl p-4 flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">{s.icon}</div>
              <div><p className="text-lg font-bold text-on-surface">{s.value}</p><p className="text-[10px] text-on-surface-variant">{s.label}</p></div>
            </div>
          ))}
        </div>

        {/* Tabs */}
        <div className="flex border-b border-outline-variant">
          {(['experiments','results'] as const).map(t => (
            <button key={t} onClick={() => setTab(t)}
              className={`px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors capitalize ${
                tab === t ? 'border-indigo-500 text-indigo-600' : 'border-transparent text-on-surface-variant hover:text-on-surface'
              }`}>{t === 'experiments' ? `Experiments (${experiments.length})` : `Results (${results.length})`}</button>
          ))}
        </div>

        {tab === 'experiments' && (
          <div className="space-y-3">
            {experiments.map(e => {
              const meta = STATUS_STYLES[e.status];
              return (
                <div key={e.id} className="bg-surface-container-lowest border border-outline-variant rounded-xl p-4">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-semibold text-on-surface">{e.name}</p>
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold rounded-full ${meta.badge}`}>{meta.icon}{e.status}</span>
                      </div>
                      <p className="text-xs font-mono text-on-surface-variant mt-0.5">{e.key}</p>
                      <div className="flex flex-wrap gap-3 mt-1.5 text-[11px] text-on-surface-variant">
                        <span>{e.variants.join(' vs ')}</span>
                        <span>{e.trafficPct}% traffic</span>
                        <span>{new Date(e.createdAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })}</span>
                      </div>
                    </div>
                    {e.status !== 'completed' && (
                      <button onClick={() => handleToggle(e.id)} disabled={toggling === e.id}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                          e.status === 'active'
                            ? 'border-amber-300 text-amber-600 hover:bg-amber-50'
                            : 'border-emerald-300 text-emerald-600 hover:bg-emerald-50'
                        } disabled:opacity-50`}>
                        {toggling === e.id ? <AppLoader layout="inline" size="sm" /> : e.status === 'active' ? 'Pause' : 'Resume'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {tab === 'results' && (
          <div className="space-y-4">
            {results.length > 0
              ? results.map(r => <ResultsCard key={r.id} result={r} />)
              : <div className="bg-surface-container-low border border-outline-variant rounded-xl p-10 text-center"><p className="text-sm text-on-surface-variant">No results yet.</p></div>
            }
          </div>
        )}

      </div>
    </>
  );
};

export default ExperimentDashboardPage;
