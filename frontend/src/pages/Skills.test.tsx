import { QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { AxiosError } from 'axios';
import { http, HttpResponse } from 'msw';
import { HelmetProvider } from 'react-helmet-async';
import { MemoryRouter } from 'react-router-dom';
import toast from 'react-hot-toast';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Skills from './Skills';
import { queryClient } from '@/lib/queryClient';
import { queryKeys } from '@/lib/queryKeys';
import { SUBSCRIPTION_QUERY_KEY } from '@/lib/subscriptionUtils';
import { tokenStore } from '@/lib/tokenStore';
import { skillsApi } from '@/services/skillsApi';
import { MOCK_JOBS } from '@/test/fixtures';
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

const futureExpPayload = btoa(JSON.stringify({ sub: 'user-1', exp: 4102444800 }));
const TEST_JWT = `eyJhbGciOiJIUzI1NiJ9.${futureExpPayload}.sig`;

function renderSkills() {
  return render(
    <MemoryRouter>
      <HelmetProvider>
        <QueryClientProvider client={queryClient}>
          <Skills />
        </QueryClientProvider>
      </HelmetProvider>
    </MemoryRouter>,
  );
}

describe('Skills page', () => {
  beforeEach(() => {
    queryClient.clear();
    tokenStore.setAccessOnly(TEST_JWT);
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    vi.spyOn(toast, 'success').mockImplementation(() => 'toast-success');
    vi.spyOn(toast, 'error').mockImplementation(() => 'toast-error');
    server.use(
      http.get('*/api/v1/billing/subscription', () =>
        HttpResponse.json({
          organizationId: 'org-1',
          plan: 'ENTERPRISE',
          effectivePlan: 'ENTERPRISE',
          status: 'ACTIVE',
          trialEndsAt: null,
          currentPeriodEnd: null,
          cancelAtPeriodEnd: false,
          daysRemaining: 0,
          hasBillingAccount: false,
          canManageBilling: false,
          usageThisMonth: { aiRuns: 0, applications: 0 },
          limits: { aiRunsPerMonth: -1, applicationsPerMonth: -1, cvUploads: -1, teamMembers: -1 },
          cvUploadsTotal: 0,
          allowedSkills: [
            'evaluate',
            'tailor-resume',
            'cover-letter',
            'prep-interview',
            'salary-negotiation',
            'linkedin-optimize',
            'outreach',
            'apply',
            'research',
            'skills-gap-plan',
            'scan',
          ],
        }),
      ),
    );
  });

  afterEach(() => {
    queryClient.clear();
    tokenStore.clear();
    vi.restoreAllMocks();
  });

  it('routes tailor-resume PDF button to /skills/pdf/:id/resume and not /tailor-resume', async () => {
    const requestedUrls: string[] = [];
    server.use(
      http.get('*/api/v1/skills/pdf/:userJobId/resume', ({ request }) => {
        requestedUrls.push(new URL(request.url).pathname);
        return new HttpResponse(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34]), {
          status: 200,
          headers: { 'Content-Type': 'application/pdf' },
        });
      }),
      http.get('*/api/v1/skills/pdf/:userJobId/:skillName', ({ request }) => {
        requestedUrls.push(new URL(request.url).pathname);
        return new HttpResponse(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34]), {
          status: 200,
          headers: { 'Content-Type': 'application/pdf' },
        });
      }),
    );

    renderSkills();

    const tailorTitle = await screen.findByText('Tailor My CV');
    const tailorRow = tailorTitle.closest('div.p-4') as HTMLElement;
    expect(tailorRow).toBeTruthy();

    fireEvent.click(within(tailorRow).getByRole('button', { name: /pdf/i }));

    const expectedJobId = MOCK_JOBS[0]!.userJobId;
    await waitFor(() => {
      expect(requestedUrls).toContain(`/api/v1/skills/pdf/${expectedJobId}/resume`);
    });
    expect(requestedUrls).not.toContain(`/api/v1/skills/pdf/${expectedJobId}/tailor-resume`);
    expect(toast.success).toHaveBeenCalledWith(expect.stringContaining('PDF generated'));
  });

  it('routes non-resume skill PDF buttons to /skills/pdf/:id/:skillName', async () => {
    const requestedUrls: string[] = [];
    server.use(
      http.get('*/api/v1/skills/pdf/:userJobId/:skillName', ({ request }) => {
        requestedUrls.push(new URL(request.url).pathname);
        return new HttpResponse(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34]), {
          status: 200,
          headers: { 'Content-Type': 'application/pdf' },
        });
      }),
    );

    renderSkills();

    const coverTitle = await screen.findByText('Cover Letter');
    const coverRow = coverTitle.closest('div.p-4') as HTMLElement;
    fireEvent.click(within(coverRow).getByRole('button', { name: /pdf/i }));

    const expectedJobId = MOCK_JOBS[0]!.userJobId;
    await waitFor(() => {
      expect(requestedUrls).toContain(`/api/v1/skills/pdf/${expectedJobId}/cover-letter`);
    });
  });

  it('runs tailor-resume RESULT, displays token badge, and invalidates usage + subscription', async () => {
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    server.use(
      http.post('*/api/v1/skills/start', () =>
        HttpResponse.json({
          type: 'RESULT',
          skillName: 'tailor-resume',
          tokensUsed: 4123,
          data: {
            summary: 'Tailored CV output for Senior Engineer',
          },
        }),
      ),
    );

    renderSkills();

    const tailorTitle = await screen.findByText('Tailor My CV');
    const tailorRow = tailorTitle.closest('div.p-4') as HTMLElement;
    fireEvent.click(within(tailorRow).getByRole('button', { name: /^run$/i }));

    await waitFor(() => {
      expect(screen.getByText(/4k tokens used to generate this/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/Tailored CV output for Senior Engineer/i)).toBeInTheDocument();
    expect(toast.success).toHaveBeenCalledWith(expect.stringContaining('completed successfully'));
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.usage.limits() });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: SUBSCRIPTION_QUERY_KEY });
  });

  it('shows error toast and skips usage invalidation on SkillRunResponse ERROR or timeout', async () => {
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    server.use(
      http.post('*/api/v1/skills/start', () =>
        HttpResponse.json({
          type: 'ERROR',
          skillName: 'cover-letter',
          tokensUsed: 0,
          errorMessage: 'Daily token budget exhausted. Please try again tomorrow.',
        }),
      ),
    );

    renderSkills();

    const coverTitle = await screen.findByText('Cover Letter');
    const coverRow = coverTitle.closest('div.p-4') as HTMLElement;
    fireEvent.click(within(coverRow).getByRole('button', { name: /^run$/i }));

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(
        'Daily token budget exhausted. Please try again tomorrow.',
      );
    });
    expect(toast.success).not.toHaveBeenCalled();
    expect(invalidateSpy).not.toHaveBeenCalled();

    vi.spyOn(skillsApi, 'start').mockRejectedValueOnce(
      new AxiosError('timeout of 420000ms exceeded', 'ECONNABORTED'),
    );

    const tailorTitle = await screen.findByText('Tailor My CV');
    const tailorRow = tailorTitle.closest('div.p-4') as HTMLElement;
    fireEvent.click(within(tailorRow).getByRole('button', { name: /^run$/i }));

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(expect.stringMatching(/timed out/i));
    });
    expect(toast.error).not.toHaveBeenCalledWith(expect.stringMatching(/420000/));
    expect(invalidateSpy).not.toHaveBeenCalled();
  });
});
