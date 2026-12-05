import { QueryClientProvider } from '@tanstack/react-query';
import { act, render, renderHook, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { NavUsagePills } from '@/components/dashboard/NavUsagePills';
import { useUsageLimits } from '@/hooks/queries/useUsageLimits';
import { useSkill } from '@/hooks/useSkill';
import { queryClient } from '@/lib/queryClient';
import { server } from '@/test/server';

function makeUsagePayload(tokensUsed: number, skillRunsUsed: number) {
  const tokenLimit = 500_000;
  const runLimit = 200;
  return {
    jobDelivery: {
      key: 'job_delivery',
      label: 'Jobs Left',
      used: 3,
      limit: 25,
      remaining: 22,
      resetsAt: '2099-01-02T00:00:00.000Z',
      resetDescription: 'Resets at midnight (Europe/Dublin)',
    },
    aiTokens: {
      key: 'ai_tokens',
      label: 'AI Tokens',
      used: tokensUsed,
      limit: tokenLimit,
      remaining: tokenLimit - tokensUsed,
      resetsAt: '2099-01-02T00:00:00.000Z',
      resetDescription: 'Resets at midnight (Europe/Dublin)',
    },
    skillRuns: {
      key: 'skill_runs',
      label: 'Skills Left',
      used: skillRunsUsed,
      limit: runLimit,
      remaining: runLimit - skillRunsUsed,
      periodStart: '2099-01-01T00:00:00.000Z',
      resetsAt: '2099-01-31T00:00:00.000Z',
      resetDescription: 'Resets on billing period end',
    },
    skillApi: { label: 'AI skill requests', requestsPerMinute: 30, windowDescription: 'Per minute' },
    generalApi: { label: 'API requests', requestsPerMinute: 60, windowDescription: 'Per minute' },
    timezoneId: 'Europe/Dublin',
    planName: 'PRO',
  };
}

describe('useSkill + NavUsagePills MSW quota sync', () => {
  beforeEach(() => {
    queryClient.clear();
  });

  afterEach(() => {
    queryClient.clear();
  });

  it('updates NavUsagePills remaining tokens and skill runs after successful CV and cover-letter runs', async () => {
    let aiTokensUsed = 50_000;
    let skillRunsUsed = 2;

    server.use(
      http.get('*/api/v1/usage/limits', () =>
        HttpResponse.json(makeUsagePayload(aiTokensUsed, skillRunsUsed)),
      ),
      http.post('*/api/v1/skills/start', async ({ request }) => {
        const body = (await request.json()) as { skillName?: string };
        const runTokens = body.skillName === 'tailor-resume' ? 4000 : 3000;
        aiTokensUsed += runTokens;
        skillRunsUsed += 1;
        return HttpResponse.json({
          type: 'RESULT',
          skillName: body.skillName,
          tokensUsed: runTokens,
          data:
            body.skillName === 'tailor-resume'
              ? { summary: 'Tailored CV', sections: [] }
              : { letter: 'Dear Manager', wordCount: 2 },
        });
      }),
    );

    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );

    render(
      <QueryClientProvider client={queryClient}>
        <NavUsagePills />
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByLabelText(/Tokens: 450k of 500k remaining/)).toBeInTheDocument();
      expect(screen.getByLabelText(/Skills: 198 of 200 remaining/)).toBeInTheDocument();
    });

    const { result } = renderHook(() => useSkill(), { wrapper });

    await act(async () => {
      await result.current.startSkill({ skillName: 'tailor-resume', userJobId: 'job-1' });
    });

    expect(result.current.state).toBe('done');
    expect(result.current.tokensUsed).toBe(4000);

    await waitFor(() => {
      expect(screen.getByLabelText(/Tokens: 446k of 500k remaining/)).toBeInTheDocument();
      expect(screen.getByLabelText(/Skills: 197 of 200 remaining/)).toBeInTheDocument();
    });

    await act(async () => {
      await result.current.startSkill({ skillName: 'cover-letter', userJobId: 'job-1' });
    });

    expect(result.current.tokensUsed).toBe(3000);

    await waitFor(() => {
      expect(screen.getByLabelText(/Tokens: 443k of 500k remaining/)).toBeInTheDocument();
      expect(screen.getByLabelText(/Skills: 196 of 200 remaining/)).toBeInTheDocument();
    });
  });

  it('deducts zero tokens when generation returns ERROR or HTTP 504 failure', async () => {
    const aiTokensUsed = 50_000;
    const skillRunsUsed = 2;

    server.use(
      http.get('*/api/v1/usage/limits', () =>
        HttpResponse.json(makeUsagePayload(aiTokensUsed, skillRunsUsed)),
      ),
      http.post('*/api/v1/skills/start', () =>
        HttpResponse.json({
          type: 'ERROR',
          skillName: 'tailor-resume',
          tokensUsed: 0,
          errorMessage: 'AI generation timed out. No tokens were deducted.',
        }),
      ),
    );

    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );

    render(
      <QueryClientProvider client={queryClient}>
        <NavUsagePills />
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByLabelText(/Tokens: 450k of 500k remaining/)).toBeInTheDocument();
    });

    const { result } = renderHook(
      () => ({ skill: useSkill(), usage: useUsageLimits() }),
      { wrapper },
    );

    await act(async () => {
      await result.current.skill.startSkill({ skillName: 'tailor-resume', userJobId: 'job-1' });
    });

    expect(result.current.skill.state).toBe('error');
    expect(result.current.skill.data).toBeNull();
    expect(result.current.skill.tokensUsed).toBeNull();

    await act(async () => {
      await result.current.usage.refetch();
    });

    expect(screen.getByLabelText(/Tokens: 450k of 500k remaining/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Skills: 198 of 200 remaining/)).toBeInTheDocument();

    server.use(
      http.post('*/api/v1/skills/start', () =>
        HttpResponse.json({ error: 'Service temporarily unavailable.' }, { status: 503 }),
      ),
    );

    await act(async () => {
      await result.current.skill.startSkill({ skillName: 'cover-letter', userJobId: 'job-1' });
    });

    expect(result.current.skill.state).toBe('error');
    expect(result.current.skill.tokensUsed).toBeNull();
    expect(screen.getByLabelText(/Tokens: 450k of 500k remaining/)).toBeInTheDocument();
  });
});
