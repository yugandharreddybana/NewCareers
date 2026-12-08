import { QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import AccountBillingPage from './AccountBillingPage';
import { queryClient } from '@/lib/queryClient';
import { queryKeys } from '@/lib/queryKeys';
import { server } from '@/test/server';

vi.mock('@/context/authCtx', () => ({
  useAuth: () => ({
    user: {
      id: 'user-1',
      name: 'Dev User',
      username: 'devuser',
      email: 'dev@NewCareers.ie',
      onboarded: true,
    },
  }),
}));

describe('AccountBillingPage', () => {
  beforeEach(() => {
    queryClient.clear();
  });

  afterEach(() => {
    queryClient.clear();
  });

  it('renders Daily AI Tokens from useUsageLimits alongside subscription usage bars and syncs after invalidation', async () => {
    let tokensUsed = 50_000;
    let aiRunsUsed = 2;

    server.use(
      http.get('*/api/v1/billing/subscription', () =>
        HttpResponse.json({
          organizationId: 'org-1',
          plan: 'PRO',
          effectivePlan: 'PRO',
          status: 'ACTIVE',
          trialEndsAt: null,
          currentPeriodEnd: '2099-02-01T00:00:00.000Z',
          cancelAtPeriodEnd: false,
          daysRemaining: 25,
          hasBillingAccount: false,
          canManageBilling: false,
          usageThisMonth: { aiRuns: aiRunsUsed, applications: 1 },
          limits: { aiRunsPerMonth: 200, applicationsPerMonth: 100, cvUploads: 10, teamMembers: 1 },
          cvUploadsTotal: 1,
        }),
      ),
      http.get('*/api/v1/billing/plans', () => HttpResponse.json([])),
      http.get('*/api/v1/usage/limits', () =>
        HttpResponse.json({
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
            limit: 500_000,
            remaining: 500_000 - tokensUsed,
            resetsAt: '2099-01-02T00:00:00.000Z',
            resetDescription: 'Resets at midnight (Europe/Dublin)',
          },
          skillRuns: {
            key: 'skill_runs',
            label: 'Skills Left',
            used: aiRunsUsed,
            limit: 200,
            remaining: 200 - aiRunsUsed,
            periodStart: '2099-01-01T00:00:00.000Z',
            resetsAt: '2099-01-31T00:00:00.000Z',
            resetDescription: 'Resets on billing period end',
          },
          skillApi: { label: 'AI skill requests', requestsPerMinute: 30, windowDescription: 'Per minute' },
          generalApi: { label: 'API requests', requestsPerMinute: 60, windowDescription: 'Per minute' },
          timezoneId: 'Europe/Dublin',
          planName: 'PRO',
        }),
      ),
    );

    render(
      <MemoryRouter>
        <QueryClientProvider client={queryClient}>
          <AccountBillingPage />
        </QueryClientProvider>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText('Daily AI Tokens')).toBeInTheDocument();
    });
    expect(
      screen.getByText(`${(50_000).toLocaleString()} / ${(500_000).toLocaleString()}`),
    ).toBeInTheDocument();
    expect(screen.getByText('AI Skill Runs')).toBeInTheDocument();
    expect(screen.getByText('2 / 200')).toBeInTheDocument();
    expect(screen.queryByText('Auto-Apply Runs')).not.toBeInTheDocument();
    expect(screen.getByText('CV Versions')).toBeInTheDocument();

    tokensUsed = 54_000;
    aiRunsUsed = 3;
    await act(async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.usage.limits() });
      await queryClient.invalidateQueries({ queryKey: ['subscription'] });
    });

    await waitFor(() => {
      expect(
        screen.getByText(`${(54_000).toLocaleString()} / ${(500_000).toLocaleString()}`),
      ).toBeInTheDocument();
      expect(screen.getByText('3 / 200')).toBeInTheDocument();
    });
  });
});
