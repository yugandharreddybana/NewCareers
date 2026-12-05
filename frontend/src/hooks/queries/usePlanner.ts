import { useQuery, useQueryClient } from '@tanstack/react-query';
import { plannerApi } from '@/services/plannerApi';

export const plannerQueryKeys = {
  all: ['planner'] as const,
  upcoming: () => [...plannerQueryKeys.all, 'upcoming'] as const,
  /** @deprecated Prefer upcoming - kept so old invalidate keys still match. */
  tasks: () => [...plannerQueryKeys.all, 'tasks'] as const,
  deadlines: () => [...plannerQueryKeys.all, 'deadlines'] as const,
};

export function usePlannerUpcomingQuery(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: plannerQueryKeys.upcoming(),
    queryFn: () => plannerApi.getUpcoming(),
    enabled: options?.enabled ?? true,
    staleTime: 30_000,
  });
}

/** Maps /planner/upcoming into the flat task list PlannerPage expects. */
export function usePlannerTasksQuery(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: plannerQueryKeys.tasks(),
    queryFn: async () => {
      const upcoming = await plannerApi.getUpcoming();
      const open = [...(upcoming.pendingTasks ?? []), ...(upcoming.overdueTasks ?? [])];
      return open.map(task => ({
        id: String(task.id),
        title: task.title,
        dueDate: task.dueDate ?? null,
        completed: task.status === 'DONE',
        priority: (task.priority?.toLowerCase() === 'high'
          ? 'high'
          : task.priority?.toLowerCase() === 'low'
            ? 'low'
            : 'medium') as 'high' | 'medium' | 'low',
        userJobId: task.userJobId ? String(task.userJobId) : undefined,
      }));
    },
    enabled: options?.enabled ?? true,
    staleTime: 30_000,
  });
}

export function usePlannerDeadlinesQuery(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: plannerQueryKeys.deadlines(),
    queryFn: async () => {
      const upcoming = await plannerApi.getUpcoming();
      return (upcoming.upcomingEvents ?? []).map(event => ({
        id: String(event.id),
        title: event.title,
        eventDate: event.eventDate,
        eventType: mapDeadlineType(event.eventType),
        userJobId: event.userJobId ? String(event.userJobId) : undefined,
      }));
    },
    enabled: options?.enabled ?? true,
    staleTime: 30_000,
  });
}

function mapDeadlineType(
  raw: string | undefined,
): 'interview' | 'assessment' | 'offer_deadline' | 'follow_up' {
  const key = (raw ?? '').toUpperCase();
  if (key === 'INTERVIEW_DATE') return 'interview';
  if (key === 'OFFER_DEADLINE') return 'offer_deadline';
  if (key === 'FOLLOW_UP') return 'follow_up';
  return 'assessment';
}

export function useInvalidatePlanner() {
  const qc = useQueryClient();
  return () => void qc.invalidateQueries({ queryKey: plannerQueryKeys.all });
}
