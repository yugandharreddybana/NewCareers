import { expect, test } from '@playwright/test';
import fs from 'node:fs/promises';
import {
  assertCoverLetterRules,
  assertCvSkillRules,
  inspectCvHtml,
  inspectDocxBuffer,
  inspectPdfBuffer,
} from './helpers/artifact-inspector';
import { SkillsE2EHarness } from './helpers/mock-api-harness';
import {
  PERSONA_FIXTURES,
  buildA4PdfBuffer,
  clickSkillCard,
  openJobSkillsTab,
  readNavUsagePills,
  resetMockLlm,
  setMockLlmScenario,
  waitForSkillModal,
  type PersonaFixture,
} from './helpers/skills-fixtures';

async function readDownloadBuffer(download: import('@playwright/test').Download): Promise<Buffer> {
  const p = await download.path();
  if (!p) throw new Error('Download path missing');
  return fs.readFile(p);
}

async function runFullPersonaWorkflow(
  page: import('@playwright/test').Page,
  harness: SkillsE2EHarness,
  persona: PersonaFixture,
  opts: { maxCvPages: number; requiredPhrasesInCv?: string[]; fromDashboardCard?: boolean },
): Promise<void> {
  await harness.createIsolatedUser({ name: persona.candidateName });
  await harness.apiFetch('/api/v1/profile', {
    method: 'PUT',
    body: {
      name: persona.candidateName,
      targetRoles: [persona.roleTitle],
      techStack: persona.expectedSkills,
      location: 'Dublin, Ireland',
      goalTitle: persona.roleTitle,
      onboarded: true,
      openToRemote: true,
    },
  });
  const cvPdf = buildA4PdfBuffer(persona.cvLines, { minBytes: 1600 });
  const uploadRes = await harness.uploadCvBuffer(`${persona.key.toLowerCase()}-cv.pdf`, 'application/pdf', cvPdf);
  expect(uploadRes.status).toBe(201);

  const userJobId = await harness.resolveUserJobId(persona);
  const limitsBefore = await harness.getUsageLimits();

  await page.goto('/dashboard');
  const initialPills = await readNavUsagePills(page);
  expect(initialPills.tokensText).toContain('50k / 50k');
  expect(initialPills.skillsText).toContain('5 / 5');

  if (opts.fromDashboardCard) {
    await page.goto('/jobs');
    const jobLink = page.getByText(persona.roleTitle).first();
    if (await jobLink.isVisible({ timeout: 5000 }).catch(() => false)) {
      await jobLink.click();
      await page.getByRole('tab', { name: /AI Skills/i }).click();
    } else {
      await openJobSkillsTab(page, userJobId);
    }
  } else {
    await openJobSkillsTab(page, userJobId);
  }

  // 1) Tailor CV via UI
  await setMockLlmScenario({
    scenario: 'normal',
    candidateName: persona.candidateName,
    promptTokens: 1300,
    completionTokens: 700,
  });
  await clickSkillCard(page, 'Tailor My CV');
  await waitForSkillModal(page);
  const modal = page.locator('[data-testid="job-skill-modal"]');
  await expect(modal.getByRole('button', { name: 'Styled CV' })).toBeVisible({ timeout: 25_000 });
  await expect(modal.locator('iframe[title="Tailored resume preview"]')).toBeVisible({ timeout: 25_000 });
  await expect(modal.getByText(/2k tokens used to generate this/i)).toBeVisible();

  const [cvPdfDl] = await Promise.all([
    page.waitForEvent('download'),
    modal.getByRole('button', { name: 'Download PDF' }).click(),
  ]);
  const cvPdfInfo = inspectPdfBuffer(await readDownloadBuffer(cvPdfDl));
  expect(cvPdfInfo.isValidPdfHeader).toBe(true);
  expect(cvPdfInfo.isA4).toBe(true);
  expect(cvPdfInfo.isUsLetter).toBe(false);
  expect(cvPdfInfo.pageCount).toBeGreaterThanOrEqual(1);
  expect(cvPdfInfo.pageCount).toBeLessThanOrEqual(opts.maxCvPages);
  expect(cvPdfInfo.hasReplacementChars).toBe(false);
  expect(cvPdfInfo.text).toContain(persona.candidateName);

  const [cvDocxDl] = await Promise.all([
    page.waitForEvent('download'),
    modal.getByRole('button', { name: 'Download DOCX' }).click(),
  ]);
  const cvDocxInfo = inspectDocxBuffer(await readDownloadBuffer(cvDocxDl));
  expect(cvDocxInfo.isValidZipMagic).toBe(true);
  expect(cvDocxInfo.isA4).toBe(true);
  expect(cvDocxInfo.isUsLetter).toBe(false);
  expect(cvDocxInfo.marginsValid).toBe(true);
  expect(cvDocxInfo.text).toContain(persona.candidateName);

  const previewRes = await harness.apiFetch<{ html: string }>(`/api/v1/skills/resume/${userJobId}/preview`);
  expect(previewRes.status).toBe(200);
  const htmlInfo = inspectCvHtml(previewRes.data.html);
  expect(htmlInfo.tableCount).toBe(0);
  expect(htmlInfo.scriptCount).toBe(0);
  expect(htmlInfo.hasA4PageCss).toBe(true);
  expect(htmlInfo.invalidHeadings).toEqual([]);
  for (const skill of persona.expectedSkills) {
    expect(htmlInfo.plainText).toContain(skill);
    expect(cvPdfInfo.text).toContain(skill);
    expect(cvDocxInfo.text).toContain(skill);
  }
  for (const phrase of opts.requiredPhrasesInCv ?? []) {
    expect(htmlInfo.plainText).toContain(phrase);
  }

  const lastCv = await harness.apiFetch<{
    data: { summary: string; keywordsAdded: string[]; sections: Array<{ name: string; rewritten?: string }> };
  }>(`/api/v1/skills/last-run/${userJobId}/tailor-resume`);
  const cvRules = assertCvSkillRules(lastCv.data.data, {
    expectedKeywords: persona.expectedKeywords,
    minKeywordMatches: 3,
    expectedEmployers: persona.expectedEmployers,
    forbiddenHallucinations: persona.forbiddenHallucinations,
  });
  expect(cvRules.violations).toEqual([]);

  await modal.locator('header button[aria-label="Close"]').click();

  // 2) Cover Letter via UI
  await setMockLlmScenario({
    scenario: 'normal',
    candidateName: persona.candidateName,
    promptTokens: 600,
    completionTokens: 400,
  });
  await clickSkillCard(page, 'Cover Letter');
  await waitForSkillModal(page);
  await expect(modal.getByText(/Professional & Direct/i)).toBeVisible({ timeout: 25_000 });
  await expect(modal.getByText(/1k tokens used to generate this/i)).toBeVisible();

  const [clPdfDl] = await Promise.all([
    page.waitForEvent('download'),
    modal.getByRole('button', { name: 'Download PDF' }).click(),
  ]);
  const clPdfInfo = inspectPdfBuffer(await readDownloadBuffer(clPdfDl));
  expect(clPdfInfo.isValidPdfHeader).toBe(true);
  expect(clPdfInfo.isA4).toBe(true);
  expect(clPdfInfo.hasReplacementChars).toBe(false);
  expect(clPdfInfo.text).toContain(persona.company);
  expect(clPdfInfo.text).toContain('Yours sincerely');

  const lastCl = await harness.apiFetch<{
    data: {
      letter: string;
      toneIndicator: string;
      personalisationHighlights: string[];
      wordCount: number;
    };
  }>(`/api/v1/skills/last-run/${userJobId}/cover-letter`);
  const clRules = assertCoverLetterRules(lastCl.data.data, {
    candidateName: persona.candidateName,
    companyName: persona.company,
    roleTitle: persona.roleTitle,
    expectedKeywords: persona.expectedKeywords,
    minKeywordMatches: 3,
    forbiddenHallucinations: persona.forbiddenHallucinations,
  });
  expect(clRules.violations).toEqual([]);

  // 3) Verify NavUsagePills + REST usage/limits + usage/tokens match 3,000 tokens & +2 skill runs
  await expect.poll(async () => (await readNavUsagePills(page)).tokensText).toContain('47k / 50k');
  await expect.poll(async () => (await readNavUsagePills(page)).skillsText).toContain('3 / 5');

  const limitsAfter = await harness.getUsageLimits();
  const tokensAfter = await harness.getUsageTokens();
  expect(limitsAfter.aiTokens.used - limitsBefore.aiTokens.used).toBe(3000);
  expect(limitsAfter.skillRuns.used - limitsBefore.skillRuns.used).toBe(2);
  expect(tokensAfter.totalTokens).toBe(limitsAfter.aiTokens.used);
}

test.describe('Tier 4 — Real-World End-User Application Scenarios (5 Cases)', () => {
  let harness: SkillsE2EHarness;

  test.beforeEach(async ({ page }) => {
    await resetMockLlm();
    harness = new SkillsE2EHarness(page);
    await harness.init();
  });

  test('T4-01 SWE Backend (Stripe Dublin) end-to-end CV & Cover Letter workflow', async ({ page }) => {
    await runFullPersonaWorkflow(page, harness, PERSONA_FIXTURES.SWE_BACKEND!, {
      maxCvPages: 1,
      requiredPhrasesInCv: ['Go', 'Python', 'Docker', 'Continuous Integration (CI/CD)'],
    });
  });

  test('T4-02 Senior Java / Spring (Dublin Financial Services) end-to-end workflow', async ({ page }) => {
    await runFullPersonaWorkflow(page, harness, PERSONA_FIXTURES.SENIOR_JAVA!, {
      maxCvPages: 2,
      requiredPhrasesInCv: ['Kubernetes (K8s)', 'AWS Solutions Architect', 'In Progress'],
    });
  });

  test('T4-03 Product / Platform (Dublin SaaS) end-to-end workflow', async ({ page }) => {
    await runFullPersonaWorkflow(page, harness, PERSONA_FIXTURES.PRODUCT_PLATFORM!, {
      maxCvPages: 2,
      requiredPhrasesInCv: ['Developer Experience (DX)', 'API strategy', 'organisation'],
    });
  });

  test('T4-04 Data / AI (Dublin AI Lab) end-to-end workflow', async ({ page }) => {
    await runFullPersonaWorkflow(page, harness, PERSONA_FIXTURES.DATA_AI!, {
      maxCvPages: 2,
      requiredPhrasesInCv: ['PyTorch', 'RAG', 'Apache Spark', 'MLOps'],
    });
  });

  test('T4-05 Frontend React (TechWave Ireland canonical job) full UI workflow', async ({ page }) => {
    await runFullPersonaWorkflow(page, harness, PERSONA_FIXTURES.FRONTEND_REACT!, {
      maxCvPages: 2,
      requiredPhrasesInCv: ['React', 'TypeScript', 'Tailwind CSS', 'Playwright'],
      fromDashboardCard: true,
    });
  });
});
