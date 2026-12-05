import React from 'react';
import { PageMeta } from '@/components/PageMeta';
import { AppLoader } from '@/components/ui/AppLoader';
import { api } from '@/services/api';
import { usePlannerDeadlinesQuery, usePlannerTasksQuery, useInvalidatePlanner } from '@/hooks/queries';
import toast from 'react-hot-toast';
import {
  Calendar, CheckCircle, Circle,
  Clock, Flag,
} from 'lucide-react';

interface Task {
  id: string;
  title: string;
  dueDate: string | null;
  completed: boolean;
  priority: 'high' | 'medium' | 'low';
  userJobId?: string;
}

interface Deadline {
  id: string;
  title: string;
  eventDate: string;
  eventType: 'interview' | 'assessment' | 'offer_deadline' | 'follow_up';
  userJobId?: string;
}

const PRIORITY_STYLES = {
  high:   { dot: 'bg-red-400',    label: 'bg-red-100 text-red-600' },
  medium: { dot: 'bg-amber-400',  label: 'bg-amber-100 text-amber-600' },
  low:    { dot: 'bg-gray-300',   label: 'bg-surface-container text-on-surface-variant' },
};

const EVENT_STYLES: Record<Deadline['eventType'], string> = {
  interview:      'bg-indigo-100 text-indigo-700',
  assessment:     'bg-purple-100 text-purple-700',
  offer_deadline: 'bg-emerald-100 text-emerald-700',
  follow_up:      'bg-blue-100 text-blue-700',
};

function fmtDate(iso: string) {
  const d = new Date(iso);
  const diff = Math.ceil((d.getTime() - Date.now()) / 86400000);
  const label = d.toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short' });
  if (diff <= 0) return { label, urgent: true };
  if (diff === 1) return { label: 'Tomorrow', urgent: true };
  return { label, urgent: diff <= 2 };
}

const PlannerPage: React.FC = () => {
  const invalidatePlanner = useInvalidatePlanner();
  const { data: tasksData, isLoading: tasksLoading } = usePlannerTasksQuery();
  const { data: deadlinesData, isLoading: deadlinesLoading } = usePlannerDeadlinesQuery();
  const tasks = (tasksData as Task[] | undefined) ?? [];
  const deadlines = (deadlinesData as Deadline[] | undefined) ?? [];
  const loading = tasksLoading || deadlinesLoading;

  const handleToggle = async (id: string) => {
    try {
      await api.patch(`/planner/tasks/${id}/complete`);
      invalidatePlanner();
    } catch {
      toast.error('Failed to update task.');
    }
  };

  if (loading) return <AppLoader layout="block" />;

  const pending   = tasks.filter(t => !t.completed);
  const completed = tasks.filter(t => t.completed);
  const today     = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <>
      <PageMeta title="Planner - NewCareers" />
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-6">

        <div>
          <h1 className="text-2xl font-semibold text-on-surface">Planner</h1>
          <p className="text-sm text-on-surface-variant mt-1 flex items-center gap-1.5"><Calendar size={13} />{today}</p>
          <p className="text-xs text-on-surface-variant mt-1">Tasks come from job application plans. Mark one complete when you finish it.</p>
        </div>

        {/* Upcoming deadlines */}
        {deadlines.length > 0 && (
          <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-4">
            <h2 className="text-sm font-semibold text-on-surface mb-3 flex items-center gap-2"><Flag size={14} className="text-red-400" /> Upcoming Deadlines</h2>
            <div className="space-y-2">
              {deadlines.map(d => {
                const { label, urgent } = fmtDate(d.eventDate);
                return (
                  <div key={d.id} className={`flex items-center justify-between px-3 py-2.5 rounded-xl border ${ urgent ? 'bg-red-50 border-red-200' : 'bg-surface-container-low border-outline-variant'}`}>
                    <div>
                      <p className="text-sm font-medium text-on-surface">{d.title}</p>
                      <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full capitalize ${EVENT_STYLES[d.eventType]}`}>{d.eventType.replace('_', ' ')}</span>
                    </div>
                    <div className="text-right">
                      <p className={`text-xs font-semibold ${ urgent ? 'text-red-600' : 'text-on-surface-variant'}`}>{label}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Pending tasks */}
        <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-4">
          <h2 className="text-sm font-semibold text-on-surface mb-3">Tasks ({pending.length} pending)</h2>
          {pending.length === 0 && <p className="text-sm text-on-surface-variant text-center py-6">🎉 All caught up!</p>}
          <div className="space-y-1">
            {pending.map(t => {
              const due = t.dueDate ? fmtDate(t.dueDate) : null;
              return (
                <div key={t.id} className="flex items-center gap-3 px-2 py-2.5 rounded-lg hover:bg-surface-container-low group">
                  <button aria-label="Mark as complete" onClick={() => handleToggle(t.id)} className="shrink-0 text-gray-300 hover:text-indigo-500 transition-colors">
                    <Circle size={18} />
                  </button>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-on-surface">{t.title}</p>
                    {due && <p className={`text-[11px] flex items-center gap-1 mt-0.5 ${ due.urgent ? 'text-red-500 font-semibold' : 'text-on-surface-variant'}`}><Clock size={10} />{due.label}</p>}
                  </div>
                  <span className={`w-2 h-2 rounded-full shrink-0 ${PRIORITY_STYLES[t.priority].dot}`} />
                </div>
              );
            })}
          </div>
        </div>

        {/* Completed */}
        {completed.length > 0 && (
          <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-4">
            <h2 className="text-sm font-semibold text-on-surface-variant mb-3">Completed ({completed.length})</h2>
            <div className="space-y-1">
              {completed.map(t => (
                <div key={t.id} className="flex items-center gap-3 px-2 py-2 rounded-lg opacity-50">
                  <button aria-label="Mark as incomplete" onClick={() => handleToggle(t.id)} className="shrink-0 text-emerald-400">
                    <CheckCircle size={18} />
                  </button>
                  <p className="text-sm text-on-surface-variant line-through">{t.title}</p>
                </div>
              ))}
            </div>
          </div>
        )}

      </div>
    </>
  );
};

export default PlannerPage;
