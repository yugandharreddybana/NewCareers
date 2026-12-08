import { QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import toast from 'react-hot-toast';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { JobDetailSkillsTab } from './JobDetailSkillsTab';
import { queryClient } from '@/lib/queryClient';
import { MOCK_JOB_DETAIL } from '@/test/fixtures';
import { server } from '@/test/server';

vi.mock('@/context/authCtx', () => ({
  useAuth: () => ({
    user: {
      id: 'user-1',
      name: 'Dev User',
      username: 'devuser',
      email: 'dev@careerops.ie',
      onboarded: true,
    },
  }),
}));

function renderTab() {
  return render(
    <MemoryRouter>
      <QueryClientProvider client={queryClient}>
        <JobDetailSkillsTab job={MOCK_JOB_DETAIL} />
      </QueryClientProvider>
    </MemoryRouter>,
  );
}

describe('JobDetailSkillsTab', () => {
  beforeEach(() => {
    queryClient.clear();
    server.use(
      http.get('*/api/v1/billing/subscription', () =>
        HttpResponse.json({
          organizationId: 'org-1',
          plan: 'PRO',
          effectivePlan: 'PRO',
          status: 'ACTIVE',
          trialEndsAt: null,
          currentPeriodEnd: null,
          cancelAtPeriodEnd: false,
          daysRemaining: 0,
          hasBillingAccount: false,
          canManageBilling: false,
          usageThisMonth: { aiRuns: 0, applications: 0 },
          limits: { aiRunsPerMonth: 200, applicationsPerMonth: 100, cvUploads: 10, teamMembers: 1 },
          cvUploadsTotal: 1,
          allowedSkills: ['evaluate', 'tailor-resume', 'cover-letter'],
        }),
      ),
    );
  });

  afterEach(() => {
    queryClient.clear();
    vi.restoreAllMocks();
  });

  it('clears stale cover-letter runHistory on Re-run and shows updated output & token badge', async () => {
    let runCount = 0;
    let historyCalls = 0;

    server.use(
      http.get('*/api/v1/skills/last-run/:userJobId/:skillName', () => new HttpResponse(null, { status: 204 })),
      http.get('*/api/v1/skills/run-history/:userJobId/:skillName', () => {
        historyCalls += 1;
        if (historyCalls === 1) {
          return HttpResponse.json([
            {
              id: 'run-1',
              createdAt: '2026-12-05T10:00:00Z',
              totalTokens: 2100,
              output: { letter: 'Old cover letter body', wordCount: 4 },
            },
            {
              id: 'run-0',
              createdAt: '2026-12-05T09:00:00Z',
              totalTokens: 1800,
              output: { letter: 'Older cover letter body', wordCount: 4 },
            },
          ]);
        }
        return HttpResponse.json([
          {
            id: 'run-2',
            createdAt: '2026-12-05T12:00:00Z',
            totalTokens: 4100,
            output: { letter: 'Freshly tailored cover letter', wordCount: 4 },
          },
          {
            id: 'run-1',
            createdAt: '2026-12-05T10:00:00Z',
            totalTokens: 2100,
            output: { letter: 'Old cover letter body', wordCount: 4 },
          },
        ]);
      }),
      http.post('*/api/v1/skills/start', async () => {
        runCount += 1;
        if (runCount === 1) {
          return HttpResponse.json({
            type: 'RESULT',
            skillName: 'cover-letter',
            tokensUsed: 2100,
            data: { letter: 'Old cover letter body', wordCount: 4 },
          });
        }
        // Delay history or keep fresh result visible immediately on Re-run
        return HttpResponse.json({
          type: 'RESULT',
          skillName: 'cover-letter',
          tokensUsed: 4100,
          data: { letter: 'Freshly tailored cover letter', wordCount: 4 },
        });
      }),
    );

    renderTab();

    const coverCard = await screen.findByText('Cover Letter');
    fireEvent.click(coverCard);

    await waitFor(() => {
      expect(screen.getByText('Old cover letter body')).toBeInTheDocument();
    });
    expect(screen.getByText(/2k tokens used to generate this/i)).toBeInTheDocument();

    const historyCountBeforeRerun = historyCalls;
    fireEvent.click(screen.getByRole('button', { name: /^re-run$/i }));

    await waitFor(() => {
      expect(screen.getByText('Freshly tailored cover letter')).toBeInTheDocument();
    });
    expect(screen.getByText(/4k tokens used to generate this/i)).toBeInTheDocument();
    expect(historyCalls).toBeGreaterThan(historyCountBeforeRerun);
  });

  it('clears runHistory on modal close and skill switch so previous skill output never leaks', async () => {
    let resolveCoverHistory!: (value: Response) => void;
    const delayedCoverHistory = new Promise<Response>(resolve => {
      resolveCoverHistory = resolve;
    });

    server.use(
      http.get('*/api/v1/skills/last-run/:userJobId/:skillName', () => new HttpResponse(null, { status: 204 })),
      http.get('*/api/v1/skills/run-history/:userJobId/:skillName', ({ params }) => {
        if (params.skillName === 'tailor-resume') {
          return HttpResponse.json([
            {
              id: 'tailor-run-1',
              createdAt: '2026-12-05T10:00:00Z',
              totalTokens: 3200,
              output: {
                summary: 'Tailored CV Summary Leaked Check',
                sections: [{ name: 'Experience', rewritten: 'Did X' }],
              },
            },
          ]);
        }
        return delayedCoverHistory;
      }),
      http.post('*/api/v1/skills/start', async ({ request }) => {
        const body = (await request.json()) as { skillName?: string };
        if (body.skillName === 'tailor-resume') {
          return HttpResponse.json({
            type: 'RESULT',
            skillName: 'tailor-resume',
            tokensUsed: 3200,
            data: {
              summary: 'Tailored CV Summary Leaked Check',
              sections: [{ name: 'Experience', rewritten: 'Did X' }],
            },
          });
        }
        return HttpResponse.json({
          type: 'RESULT',
          skillName: 'cover-letter',
          tokensUsed: 2200,
          data: { letter: 'Clean cover letter output', wordCount: 4 },
        });
      }),
    );

    renderTab();

    fireEvent.click(await screen.findByText('Tailor My CV'));
    const tailorModal = await screen.findByTestId('job-skill-modal');
    await waitFor(() => {
      expect(within(tailorModal).getByRole('button', { name: /section changes/i })).toBeInTheDocument();
    });

    fireEvent.click(within(tailorModal).getByRole('button', { name: /^close$/i }));
    await waitFor(() => {
      expect(screen.queryByTestId('job-skill-modal')).not.toBeInTheDocument();
    });

    fireEvent.click(await screen.findByText('Cover Letter'));
    const coverModal = await screen.findByTestId('job-skill-modal');

    await waitFor(() => {
      expect(within(coverModal).getByText('Clean cover letter output')).toBeInTheDocument();
    });
    expect(coverModal.textContent).not.toMatch(/Tailored CV Summary Leaked Check/i);
    expect(coverModal.textContent).not.toMatch(/couldn't render the enhanced cover letter view/i);

    resolveCoverHistory(
      HttpResponse.json([
        {
          id: 'cover-run-1',
          createdAt: '2026-12-05T12:00:00Z',
          totalTokens: 2200,
          output: { letter: 'Clean cover letter output', wordCount: 4 },
        },
      ]),
    );
    await waitFor(() => {
      expect(within(coverModal).getByText('Clean cover letter output')).toBeInTheDocument();
    });
  });

  it('does not mark skills done or fire success toast when Run All returns all ERROR results', async () => {
    const successSpy = vi.spyOn(toast, 'success');

    server.use(
      http.post('*/api/v1/skills/run-all-async/:userJobId', () =>
        HttpResponse.json({
          id: 'batch-err-1',
          userJobId: MOCK_JOB_DETAIL.userJobId,
          status: 'completed',
          total: 2,
          completed: 2,
          createdAt: '2026-12-05T12:00:00Z',
          results: {
            'tailor-resume': { type: 'ERROR', errorMessage: 'Service temporarily unavailable.' },
            'cover-letter': { type: 'ERROR', errorMessage: 'Service temporarily unavailable.' },
          },
        }),
      ),
    );

    renderTab();

    const runAllBtn = await screen.findByRole('button', { name: /run all skills/i });
    fireEvent.click(runAllBtn);

    await waitFor(() => {
      expect(screen.getByText(/run all failed to complete any skills/i)).toBeInTheDocument();
    });
    expect(successSpy).not.toHaveBeenCalled();
    expect(screen.queryByText(/background run finished/i)).not.toBeInTheDocument();
  });
});
