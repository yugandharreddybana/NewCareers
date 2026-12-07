import { expect, test } from '@playwright/test';
import {
  assertCoverLetterRules,
  assertCvSkillRules,
  inspectCvHtml,
  inspectDocxBuffer,
  inspectPdfBuffer,
} from './helpers/artifact-inspector';
import { SkillsE2EHarness } from './helpers/mock-api-harness';
import {
  BOUNDARY_CVS,
  PERSONA_FIXTURES,
  buildA4PdfBuffer,
  clickSkillCard,
  getMockLlmRequests,
  openJobSkillsTab,
  readNavUsagePills,
  resetMockLlm,
  setMockLlmScenario,
  waitForSkillModal,
} from './helpers/skills-fixtures';

test.describe('Tier 3 — Cross-Feature Pairwise Combinations (8 Cases)', () => {
  let harness: SkillsE2EHarness;

  test.beforeEach(async ({ page }) => {
    await resetMockLlm();
    harness = new SkillsE2EHarness(page);
    await harness.init();
  });

  test('T3-01 Sequential CV + Cover Letter for same JD align keywords & accumulate exact tokens', async ({ page }) => {
    await harness.upgradeToPro();
    const persona = PERSONA_FIXTURES.FRONTEND_REACT!;
    const userJobId = await harness.resolveUserJobId(persona);
    const limitsBefore = await harness.getUsageLimits();

    await openJobSkillsTab(page, userJobId);

    // Run CV with 2,000 tokens
    await setMockLlmScenario({ scenario: 'normal', promptTokens: 1300, completionTokens: 700 });
    await clickSkillCard(page, 'Tailor My CV');
    await waitForSkillModal(page);
    const modal = page.locator('[data-testid="job-skill-modal"]');
    await expect(modal.getByText(/2k tokens used to generate this/i)).toBeVisible({ timeout: 20_000 });
    await modal.locator('header button[aria-label="Close"]').click();

    // Run Cover Letter with 1,000 tokens
    await setMockLlmScenario({ scenario: 'normal', promptTokens: 600, completionTokens: 400 });
    await clickSkillCard(page, 'Cover Letter');
    await waitForSkillModal(page);
    await expect(modal.getByText(/1k tokens used to generate this/i)).toBeVisible({ timeout: 20_000 });

    const limitsAfter = await harness.getUsageLimits();
    expect(limitsAfter.aiTokens.used - limitsBefore.aiTokens.used).toBe(3000);
    expect(limitsAfter.skillRuns.used - limitsBefore.skillRuns.used).toBe(2);

    const lastCv = await harness.apiFetch<{ data: { summary: string; keywordsAdded: string[]; sections: Array<{ name: string; rewritten?: string }> } }>(
      `/api/v1/skills/last-run/${userJobId}/tailor-resume`,
    );
    const lastCl = await harness.apiFetch<{ data: { letter: string; toneIndicator: string; personalisationHighlights: string[]; wordCount: number } }>(
      `/api/v1/skills/last-run/${userJobId}/cover-letter`,
    );
    expect(
      assertCvSkillRules(lastCv.data.data, { expectedKeywords: persona.expectedKeywords, minKeywordMatches: 3 }).violations,
    ).toEqual([]);
    expect(
      assertCoverLetterRules(lastCl.data.data, {
        candidateName: persona.candidateName,
        companyName: persona.company,
        roleTitle: persona.roleTitle,
        expectedKeywords: persona.expectedKeywords,
        minKeywordMatches: 3,
      }).violations,
    ).toEqual([]);
  });

  test('T3-02 Full export pack (HTML, CV PDF, CV DOCX, Cover Letter PDF) shares content & A4 geometry', async () => {
    const persona = PERSONA_FIXTURES.FRONTEND_REACT!;
    const userJobId = await harness.resolveUserJobId(persona);

    await harness.apiFetch('/api/v1/skills/start', {
      method: 'POST',
      body: { skillName: 'tailor-resume', userJobId },
    });
    await harness.apiFetch('/api/v1/skills/start', {
      method: 'POST',
      body: { skillName: 'cover-letter', userJobId },
    });

    const preview = await harness.apiFetch<{ html: string }>(`/api/v1/skills/resume/${userJobId}/preview`);
    const cvPdfRes = await harness.apiFetch(`/api/v1/skills/pdf/${userJobId}/resume`);
    const cvDocxRes = await harness.apiFetch(`/api/v1/skills/docx/${userJobId}/resume`);
    const clPdfRes = await harness.apiFetch(`/api/v1/skills/pdf/${userJobId}/cover-letter`);

    expect(preview.status).toBe(200);
    expect(cvPdfRes.status).toBe(200);
    expect(cvDocxRes.status).toBe(200);
    expect(clPdfRes.status).toBe(200);

    const html = inspectCvHtml(preview.data.html);
    const cvPdf = inspectPdfBuffer(cvPdfRes.buffer);
    const cvDocx = inspectDocxBuffer(cvDocxRes.buffer);
    const clPdf = inspectPdfBuffer(clPdfRes.buffer);

    expect(html.tableCount).toBe(0);
    expect(html.hasA4PageCss).toBe(true);
    expect(cvPdf.isA4).toBe(true);
    expect(cvDocx.isA4).toBe(true);
    expect(clPdf.isA4).toBe(true);

    for (const employer of persona.expectedEmployers) {
      expect(html.plainText).toContain(employer);
      expect(cvPdf.text).toContain(employer);
      expect(cvDocx.text).toContain(employer);
    }
    expect(clPdf.text).toContain(persona.company);
    expect(clPdf.text).toContain('Yours sincerely');
  });

  test('T3-03 Quota sync across NavUsagePills, Panels, usage/limits & AccountBillingPage', async ({ page }) => {
    const userJobId = await harness.resolveUserJobId(PERSONA_FIXTURES.FRONTEND_REACT!);
    await page.goto('/dashboard');
    const pillsBefore = await readNavUsagePills(page);
    expect(pillsBefore.tokensText).toContain('50k / 50k');
    expect(pillsBefore.skillsText).toContain('5 / 5');

    await openJobSkillsTab(page, userJobId);
    await setMockLlmScenario({ scenario: 'normal', promptTokens: 2000, completionTokens: 1000 });
    await clickSkillCard(page, 'Tailor My CV');
    await waitForSkillModal(page);
    const modal = page.locator('[data-testid="job-skill-modal"]');
    await expect(modal.getByText(/3k tokens used to generate this/i)).toBeVisible({ timeout: 20_000 });
    await modal.locator('header button[aria-label="Close"]').click();

    await setMockLlmScenario({ scenario: 'normal', promptTokens: 1400, completionTokens: 600 });
    await clickSkillCard(page, 'Cover Letter');
    await waitForSkillModal(page);
    await expect(modal.getByText(/2k tokens used to generate this/i)).toBeVisible({ timeout: 20_000 });
    await modal.locator('header button[aria-label="Close"]').click();

    await expect.poll(async () => (await readNavUsagePills(page)).tokensText).toContain('45k / 50k');
    await expect.poll(async () => (await readNavUsagePills(page)).skillsText).toContain('3 / 5');

    const limits = await harness.getUsageLimits();
    expect(limits.aiTokens.used).toBe(5000);
    expect(limits.aiTokens.remaining).toBe(45_000);
    expect(limits.skillRuns.used).toBe(2);
    expect(limits.skillRuns.remaining).toBe(3);

    await page.goto('/account/billing');
    await expect(page.getByText('Current Usage')).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText('5,000 / 50,000')).toBeVisible();
    await expect(page.getByText('2 / 5')).toBeVisible();
  });

  test('T3-04 Primary LLM 503 failover to secondary provider succeeds & deducts secondary tokens once', async () => {
    if (harness.mode === 'mock') harness.failoverEnabled = true;
    await setMockLlmScenario({
      providerScenarios: { openai: 'server_503', gemini: 'normal' },
      promptTokens: 700,
      completionTokens: 500,
    });

    const limitsBefore = await harness.getUsageLimits();
    const userJobId = await harness.resolveUserJobId(PERSONA_FIXTURES.FRONTEND_REACT!);
    const res = await harness.apiFetch<{
      type: string;
      tokensUsed?: number;
      data: {
        summary: string;
        sections: Array<{ name: string; rewritten?: string }>;
        provider?: string;
        tokensUsed?: number;
      };
    }>('/api/v1/skills/start', {
      method: 'POST',
      body: { skillName: 'tailor-resume', userJobId },
    });

    expect(res.status).toBe(200);
    expect(res.data.type).toBe('RESULT');
    expect(
      assertCvSkillRules(res.data.data, { expectedKeywords: PERSONA_FIXTURES.FRONTEND_REACT!.expectedKeywords })
        .violations,
    ).toEqual([]);

    const limitsAfter = await harness.getUsageLimits();
    expect(limitsAfter.aiTokens.used - limitsBefore.aiTokens.used).toBe(1200);
    expect(limitsAfter.skillRuns.used - limitsBefore.skillRuns.used).toBe(1);
  });

  test('T3-05 Cache hit (forceRefresh=false) charges 0 vs forceRefresh=true & versioned cover-letter', async () => {
    await harness.upgradeToPro();
    const userJobId = await harness.resolveUserJobId(PERSONA_FIXTURES.FRONTEND_REACT!);
    await setMockLlmScenario({ scenario: 'normal', promptTokens: 1200, completionTokens: 800 });

    // Step 1: initial CV run (+2000 tokens, +1 run)
    const run1 = await harness.apiFetch<{ type: string }>('/api/v1/skills/start', {
      method: 'POST',
      body: { skillName: 'tailor-resume', userJobId, forceRefresh: false },
    });
    expect(run1.data.type).toBe('RESULT');
    const after1 = await harness.getUsageLimits();
    const reqs1 = (await getMockLlmRequests()).count;

    // Step 2: cached hit (0 extra tokens, 0 extra runs, 0 LLM requests)
    const run2 = await harness.apiFetch<{ type: string }>('/api/v1/skills/start', {
      method: 'POST',
      body: { skillName: 'tailor-resume', userJobId, forceRefresh: false },
    });
    expect(run2.data.type).toBe('RESULT');
    const after2 = await harness.getUsageLimits();
    expect(after2.aiTokens.used).toBe(after1.aiTokens.used);
    expect(after2.skillRuns.used).toBe(after1.skillRuns.used);
    expect((await getMockLlmRequests()).count).toBe(reqs1);

    // Step 3: forceRefresh=true (+2000 tokens, +1 run)
    const run3 = await harness.apiFetch<{ type: string }>('/api/v1/skills/start', {
      method: 'POST',
      body: { skillName: 'tailor-resume', userJobId, forceRefresh: true },
    });
    expect(run3.data.type).toBe('RESULT');
    const after3 = await harness.getUsageLimits();
    expect(after3.aiTokens.used - after2.aiTokens.used).toBe(2000);
    expect(after3.skillRuns.used - after2.skillRuns.used).toBe(1);

    // Step 4: Cover letter runs append version history up to 3
    for (let i = 0; i < 4; i += 1) {
      await harness.apiFetch('/api/v1/skills/start', {
        method: 'POST',
        body: { skillName: 'cover-letter', userJobId },
      });
    }
    const history = await harness.apiFetch<Array<{ id: string }>>(
      `/api/v1/skills/run-history/${userJobId}/cover-letter`,
    );
    expect(history.data.length).toBe(3);
  });

  test('T3-06 Recovery after failure: failed run deducts 0, Re-run succeeds & deducts exact tokens', async ({ page }) => {
    const userJobId = await harness.resolveUserJobId(PERSONA_FIXTURES.FRONTEND_REACT!);
    const limitsBefore = await harness.getUsageLimits();

    await setMockLlmScenario({ scenario: 'server_503', promptTokens: 1200, completionTokens: 800 });
    await openJobSkillsTab(page, userJobId);
    await clickSkillCard(page, 'Tailor My CV');
    await waitForSkillModal(page);

    const modal = page.locator('[data-testid="job-skill-modal"]');
    await expect(modal.locator('p.text-red-700, p.dark\\:text-red-300').first()).toBeVisible({ timeout: 20_000 });

    const limitsAfterFail = await harness.getUsageLimits();
    expect(limitsAfterFail.aiTokens.used).toBe(limitsBefore.aiTokens.used);
    expect(limitsAfterFail.skillRuns.used).toBe(limitsBefore.skillRuns.used);

    await setMockLlmScenario({ scenario: 'normal', promptTokens: 1200, completionTokens: 800 });
    await modal.getByRole('button', { name: /Re-run|Run/i }).click();
    await expect(modal.getByRole('button', { name: 'Styled CV' })).toBeVisible({ timeout: 20_000 });
    await expect(modal.getByText(/2k tokens used to generate this/i)).toBeVisible();
    await expect(modal.locator('p.text-red-700')).toHaveCount(0);

    const limitsAfterRecover = await harness.getUsageLimits();
    expect(limitsAfterRecover.aiTokens.used - limitsBefore.aiTokens.used).toBe(2000);
    expect(limitsAfterRecover.skillRuns.used - limitsBefore.skillRuns.used).toBe(1);
  });

  test('T3-07 CV replacement & re-activation invalidates stale tailor-resume cache', async () => {
    const userJobId = await harness.resolveUserJobId(PERSONA_FIXTURES.FRONTEND_REACT!);
    const cv1Res = await harness.uploadCvBuffer(
      'cv1.pdf',
      'application/pdf',
      buildA4PdfBuffer(PERSONA_FIXTURES.FRONTEND_REACT!.cvLines, { minBytes: 1500 }),
    );
    expect(cv1Res.status).toBe(201);
    const cv1Id = cv1Res.data.id!;

    await harness.apiFetch('/api/v1/skills/start', {
      method: 'POST',
      body: { skillName: 'tailor-resume', userJobId },
    });
    const preview1 = await harness.apiFetch<{ html: string }>(`/api/v1/skills/resume/${userJobId}/preview`);
    expect(preview1.data.html).toContain('Emerald Cloud Systems');

    // Upload CV_2 (Atlas Cloud)
    const cv2Res = await harness.uploadCvBuffer(
      'cv2.pdf',
      'application/pdf',
      buildA4PdfBuffer(BOUNDARY_CVS.CV_REPLACEMENT_V2, { minBytes: 1500 }),
    );
    expect(cv2Res.status).toBe(201);

    await harness.apiFetch('/api/v1/skills/start', {
      method: 'POST',
      body: { skillName: 'tailor-resume', userJobId, forceRefresh: true },
    });
    const preview2 = await harness.apiFetch<{ html: string }>(`/api/v1/skills/resume/${userJobId}/preview`);
    expect(preview2.data.html).toContain('Atlas Cloud');
    expect(preview2.data.html).not.toContain('Emerald Cloud Systems');

    // Re-activate CV_1 and regenerate
    const reactivate = await harness.apiFetch(`/api/v1/cv/${cv1Id}/activate`, { method: 'PATCH' });
    expect(reactivate.status).toBe(200);
    await harness.apiFetch('/api/v1/skills/start', {
      method: 'POST',
      body: { skillName: 'tailor-resume', userJobId, forceRefresh: true },
    });
    const preview3 = await harness.apiFetch<{ html: string }>(`/api/v1/skills/resume/${userJobId}/preview`);
    expect(preview3.data.html).toContain('Emerald Cloud Systems');
  });

  test('T3-08 Concurrent duplicate requests (inFlight dedup) execute LLM once & charge tokens once', async ({ page }) => {
    await setMockLlmScenario({
      scenario: 'normal',
      delayMs: 400,
      promptTokens: 1200,
      completionTokens: 800,
    });
    const limitsBefore = await harness.getUsageLimits();
    const userJobId = await harness.resolveUserJobId(PERSONA_FIXTURES.FRONTEND_REACT!);
    const reqsBefore = (await getMockLlmRequests()).count;

    const results = await page.evaluate(async jobId => {
      const csrfMatch = document.cookie.match(/(?:^|;\s*)co_csrf=([^;]+)/);
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      };
      if (csrfMatch?.[1]) headers['X-CSRF-Token'] = decodeURIComponent(csrfMatch[1]);

      const call = () =>
        fetch('/api/v1/skills/start', {
          method: 'POST',
          credentials: 'include',
          headers,
          body: JSON.stringify({ skillName: 'tailor-resume', userJobId: jobId }),
        }).then(async r => ({ status: r.status, body: (await r.json()) as { type: string } }));

      return Promise.all([call(), call()]);
    }, userJobId);

    expect(results[0].status).toBe(200);
    expect(results[1].status).toBe(200);
    expect(results[0].body.type).toBe('RESULT');
    expect(results[1].body.type).toBe('RESULT');

    const reqsAfter = (await getMockLlmRequests()).count;
    expect(reqsAfter - reqsBefore).toBe(1);

    const limitsAfter = await harness.getUsageLimits();
    expect(limitsAfter.aiTokens.used - limitsBefore.aiTokens.used).toBe(2000);
    expect(limitsAfter.skillRuns.used - limitsBefore.skillRuns.used).toBe(1);
  });
});
