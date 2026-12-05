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

async function readDownloadBuffer(download: import('@playwright/test').Download): Promise<Buffer> {
  const filePath = await download.path();
  if (!filePath) throw new Error('Playwright download path was null');
  return fs.readFile(filePath);
}

test.describe('Tier 1 — Feature Coverage (25 Cases: F1–F5)', () => {
  let harness: SkillsE2EHarness;

  test.beforeEach(async ({ page }) => {
    await resetMockLlm();
    harness = new SkillsE2EHarness(page);
    await harness.init();
  });

  // ── F1: CV Generation (tailor-resume) ──────────────────────────────────────

  test('T1-F1-01 Tailor CV happy path via UI click', async ({ page }) => {
    const userJobId = await harness.resolveUserJobId(PERSONA_FIXTURES.FRONTEND_REACT!);
    await openJobSkillsTab(page, userJobId);
    await clickSkillCard(page, 'Tailor My CV');
    await waitForSkillModal(page);

    const modal = page.locator('[data-testid="job-skill-modal"]');
    await expect(modal.getByRole('button', { name: 'Styled CV' })).toBeVisible({ timeout: 20_000 });
    await expect(modal.getByRole('button', { name: 'Section changes' })).toBeVisible();
    await expect(modal.getByRole('button', { name: 'Download PDF' })).toBeVisible();
    await expect(modal.getByRole('button', { name: 'Download DOCX' })).toBeVisible();
    await expect(modal.locator('iframe[title="Tailored resume preview"]')).toBeVisible();
    await expect(modal.getByText(/tokens used to generate this/i)).toBeVisible();
  });

  test('T1-F1-02 Tailor CV preview endpoint parity', async ({ page }) => {
    const userJobId = await harness.resolveUserJobId(PERSONA_FIXTURES.FRONTEND_REACT!);
    await openJobSkillsTab(page, userJobId);
    await clickSkillCard(page, 'Tailor My CV');
    await waitForSkillModal(page);
    await expect(page.getByRole('button', { name: 'Styled CV' })).toBeVisible({ timeout: 20_000 });

    const previewRes = await harness.apiFetch<{
      html: string;
      tailoredMarkdown: string;
      baselineMarkdown: string;
    }>(`/api/v1/skills/resume/${userJobId}/preview`);

    expect(previewRes.status).toBe(200);
    expect(previewRes.data.html.trim().length).toBeGreaterThan(200);
    expect(previewRes.data.tailoredMarkdown.trim().length).toBeGreaterThan(100);
    expect(previewRes.data.baselineMarkdown.trim().length).toBeGreaterThan(50);
    expect(previewRes.data.html).toContain('Orla Gallagher');
    expect(previewRes.data.html).toContain('TechWave Ireland');
  });

  test('T1-F1-03 Tailor CV PDF download via UI & API', async ({ page }) => {
    const userJobId = await harness.resolveUserJobId(PERSONA_FIXTURES.FRONTEND_REACT!);
    await openJobSkillsTab(page, userJobId);
    await clickSkillCard(page, 'Tailor My CV');
    await waitForSkillModal(page);
    const modal = page.locator('[data-testid="job-skill-modal"]');
    await expect(modal.getByRole('button', { name: 'Download PDF' })).toBeVisible({ timeout: 20_000 });

    const [download] = await Promise.all([
      page.waitForEvent('download'),
      modal.getByRole('button', { name: 'Download PDF' }).click(),
    ]);
    expect(download.suggestedFilename()).toMatch(/CV\.pdf$/i);
    const uiBuf = await readDownloadBuffer(download);
    const uiPdf = inspectPdfBuffer(uiBuf);
    expect(uiPdf.isValidPdfHeader).toBe(true);
    expect(uiPdf.byteLength).toBeGreaterThan(1024);

    const apiPdfRes = await harness.apiFetch(`/api/v1/skills/pdf/${userJobId}/resume`);
    expect(apiPdfRes.status).toBe(200);
    expect(apiPdfRes.headers['content-type']).toContain('application/pdf');
    expect(apiPdfRes.headers['content-disposition']).toMatch(/CV\.pdf"?$/i);
    const apiPdf = inspectPdfBuffer(apiPdfRes.buffer);
    expect(apiPdf.isValidPdfHeader).toBe(true);
    expect(apiPdf.byteLength).toBeGreaterThan(1024);
  });

  test('T1-F1-04 Tailor CV DOCX download via UI & API', async ({ page }) => {
    const userJobId = await harness.resolveUserJobId(PERSONA_FIXTURES.FRONTEND_REACT!);
    await openJobSkillsTab(page, userJobId);
    await clickSkillCard(page, 'Tailor My CV');
    await waitForSkillModal(page);
    const modal = page.locator('[data-testid="job-skill-modal"]');
    await expect(modal.getByRole('button', { name: 'Download DOCX' })).toBeVisible({ timeout: 20_000 });

    const [download] = await Promise.all([
      page.waitForEvent('download'),
      modal.getByRole('button', { name: 'Download DOCX' }).click(),
    ]);
    expect(download.suggestedFilename()).toMatch(/CV\.docx$/i);
    const uiBuf = await readDownloadBuffer(download);
    const uiDocx = inspectDocxBuffer(uiBuf);
    expect(uiDocx.isValidZipMagic).toBe(true);
    expect(uiDocx.hasDocumentXml).toBe(true);

    const apiDocxRes = await harness.apiFetch(`/api/v1/skills/docx/${userJobId}/resume`);
    expect(apiDocxRes.status).toBe(200);
    expect(apiDocxRes.headers['content-type']).toContain(
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    );
    expect(apiDocxRes.headers['content-disposition']).toMatch(/CV\.docx"?$/i);
    const apiDocx = inspectDocxBuffer(apiDocxRes.buffer);
    expect(apiDocx.isValidZipMagic).toBe(true);
    expect(apiDocx.hasDocumentXml).toBe(true);
  });

  test('T1-F1-05 Tailor CV persistence across reload (last-run & Skills.tsx)', async ({ page }) => {
    const userJobId = await harness.resolveUserJobId(PERSONA_FIXTURES.FRONTEND_REACT!);
    await openJobSkillsTab(page, userJobId);
    await clickSkillCard(page, 'Tailor My CV');
    await waitForSkillModal(page);
    await expect(page.getByRole('button', { name: 'Styled CV' })).toBeVisible({ timeout: 20_000 });

    const reqsBeforeReload = (await getMockLlmRequests()).count;
    let startCalledAfterReload = false;
    page.on('request', req => {
      if (req.url().includes('/skills/start') && req.method() === 'POST') {
        startCalledAfterReload = true;
      }
    });

    await page.reload();
    await expect(page.getByRole('tab', { name: /AI Skills/i })).toHaveAttribute('aria-selected', 'true');
    const completedRes = await harness.apiFetch<string[]>(`/api/v1/skills/completed/${userJobId}`);
    expect(completedRes.data).toContain('tailor-resume');

    await clickSkillCard(page, 'Tailor My CV');
    await waitForSkillModal(page);
    await expect(page.getByRole('button', { name: 'Styled CV' })).toBeVisible({ timeout: 15_000 });
    expect(startCalledAfterReload).toBe(false);
    expect((await getMockLlmRequests()).count).toBe(reqsBeforeReload);

    // Verify /skills standalone page routes Tailor My CV PDF through /skills/pdf/{id}/resume
    await page.goto('/skills');
    const tailorRow = page
      .locator('div')
      .filter({ hasText: 'Tailor My CV' })
      .filter({ has: page.getByRole('button', { name: /^PDF$/i }) })
      .last();
    await expect(tailorRow).toBeVisible({ timeout: 15_000 });

    const pdfReqPromise = page.waitForRequest(req => req.url().includes('/skills/pdf/'));
    await tailorRow.getByRole('button', { name: /^PDF$/i }).click();
    const pdfReq = await pdfReqPromise;
    expect(pdfReq.url()).toMatch(/\/api(?:\/v1)?\/skills\/pdf\/[^/]+\/resume$/);
  });

  // ── F2: Cover Letter Generation ────────────────────────────────────────────

  test('T1-F2-01 Cover letter happy path via UI click', async ({ page }) => {
    const userJobId = await harness.resolveUserJobId(PERSONA_FIXTURES.FRONTEND_REACT!);
    await openJobSkillsTab(page, userJobId);
    await clickSkillCard(page, 'Cover Letter');
    await waitForSkillModal(page);

    const modal = page.locator('[data-testid="job-skill-modal"]');
    await expect(modal.getByText(/\b4\d\d words\b/i)).toBeVisible({ timeout: 20_000 });
    await expect(modal.getByText(/Professional & Direct/i)).toBeVisible();
    await expect(modal.getByText(/What makes this personal/i)).toBeVisible();
    await expect(modal.getByText(/tokens used to generate this/i)).toBeVisible();
    await expect(modal.locator('.bg-surface-container-low p').first()).toBeVisible();
  });

  test('T1-F2-02 Cover letter copy-to-clipboard action', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    const userJobId = await harness.resolveUserJobId(PERSONA_FIXTURES.FRONTEND_REACT!);
    await openJobSkillsTab(page, userJobId);
    await clickSkillCard(page, 'Cover Letter');
    await waitForSkillModal(page);

    const modal = page.locator('[data-testid="job-skill-modal"]');
    const copyBtn = modal.getByRole('button', { name: /Copy Letter/i });
    await expect(copyBtn).toBeVisible({ timeout: 20_000 });
    await copyBtn.click();
    await expect(modal.getByRole('button', { name: /Copied!/i })).toBeVisible();

    const lastRun = await harness.apiFetch<{ data: { letter: string } }>(
      `/api/v1/skills/last-run/${userJobId}/cover-letter`,
    );
    const clipText = await page.evaluate(() => navigator.clipboard.readText());
    expect(clipText.trim()).toBe(lastRun.data.data.letter.trim());
  });

  test('T1-F2-03 Cover letter PDF export', async ({ page }) => {
    const userJobId = await harness.resolveUserJobId(PERSONA_FIXTURES.FRONTEND_REACT!);
    await openJobSkillsTab(page, userJobId);
    await clickSkillCard(page, 'Cover Letter');
    await waitForSkillModal(page);

    const modal = page.locator('[data-testid="job-skill-modal"]');
    const dlBtn = modal.getByRole('button', { name: 'Download PDF' });
    await expect(dlBtn).toBeVisible({ timeout: 20_000 });

    const [download] = await Promise.all([page.waitForEvent('download'), dlBtn.click()]);
    const buf = await readDownloadBuffer(download);
    const pdf = inspectPdfBuffer(buf);
    expect(pdf.isValidPdfHeader).toBe(true);
    expect(pdf.byteLength).toBeGreaterThan(1024);
    expect(pdf.hasReplacementChars).toBe(false);
    expect(pdf.text).toContain('TechWave Ireland');
    expect(pdf.text).toContain('Senior Frontend Engineer');
    expect(pdf.text).toContain('Yours sincerely');
  });

  test('T1-F2-04 Cover letter re-run creates versioned history (up to 3)', async ({ page }) => {
    const userJobId = await harness.resolveUserJobId(PERSONA_FIXTURES.FRONTEND_REACT!);
    await openJobSkillsTab(page, userJobId);
    await clickSkillCard(page, 'Cover Letter');
    await waitForSkillModal(page);

    const modal = page.locator('[data-testid="job-skill-modal"]');
    await expect(modal.getByRole('button', { name: 'Download PDF' })).toBeVisible({ timeout: 20_000 });

    await modal.getByRole('button', { name: 'Re-run' }).click();
    await expect(modal.getByText(/Version history \(2\)/i)).toBeVisible({ timeout: 20_000 });

    await modal.getByRole('button', { name: 'Re-run' }).click();
    await expect(modal.getByText(/Version history \(3\)/i)).toBeVisible({ timeout: 20_000 });

    const historyRes = await harness.apiFetch<
      Array<{ id: string; output: { letter: string } }>
    >(`/api/v1/skills/run-history/${userJobId}/cover-letter`);
    expect(historyRes.status).toBe(200);
    expect(historyRes.data.length).toBe(3);

    const run1Btn = modal.getByRole('button', { name: /^Run 1\b/i });
    await run1Btn.click();
    await expect(modal.getByText(/Viewing an earlier version/i)).toBeVisible();

    const pdfReqPromise = page.waitForRequest(req =>
      req.url().includes(`/skills/pdf/${userJobId}/cover-letter`),
    );
    await modal.getByRole('button', { name: 'Download PDF' }).click();
    const pdfReq = await pdfReqPromise;
    expect(pdfReq.url()).toContain(`runId=${historyRes.data[2]!.id}`);
  });

  test('T1-F2-05 Cover letter persistence across reload', async ({ page }) => {
    const userJobId = await harness.resolveUserJobId(PERSONA_FIXTURES.FRONTEND_REACT!);
    await openJobSkillsTab(page, userJobId);
    await clickSkillCard(page, 'Cover Letter');
    await waitForSkillModal(page);
    await expect(page.getByText(/Professional & Direct/i)).toBeVisible({ timeout: 20_000 });

    const limitsBeforeReload = await harness.getUsageLimits();
    await page.reload();
    await expect(page.getByRole('tab', { name: /AI Skills/i })).toHaveAttribute('aria-selected', 'true');

    const completed = await harness.apiFetch<string[]>(`/api/v1/skills/completed/${userJobId}`);
    expect(completed.data).toContain('cover-letter');

    await clickSkillCard(page, 'Cover Letter');
    await waitForSkillModal(page);
    await expect(page.getByText(/Professional & Direct/i)).toBeVisible({ timeout: 15_000 });

    const limitsAfterReload = await harness.getUsageLimits();
    expect(limitsAfterReload.aiTokens.used).toBe(limitsBeforeReload.aiTokens.used);
    expect(limitsAfterReload.skillRuns.used).toBe(limitsBeforeReload.skillRuns.used);
  });

  // ── F3: JD Alignment & career-ops-skills Rules ─────────────────────────────

  test('T1-F3-01 3-sentence Professional Summary contract', async () => {
    const userJobId = await harness.resolveUserJobId(PERSONA_FIXTURES.FRONTEND_REACT!);
    const res = await harness.apiFetch<{
      type: string;
      data: {
        summary: string;
        sections: Array<{ name: string; rewritten?: string }>;
        resumeHtml?: string;
      };
    }>('/api/v1/skills/start', {
      method: 'POST',
      body: { skillName: 'tailor-resume', userJobId },
    });
    expect(res.status).toBe(200);
    expect(res.data.type).toBe('RESULT');

    const check = assertCvSkillRules(res.data.data, { requireExactThreeSentences: true });
    expect(check.sentenceCount).toBe(3);
    expect(check.violations).toEqual([]);
  });

  test('T1-F3-02 Banned clichés & Irish English enforcement', async () => {
    const userJobId = await harness.resolveUserJobId(PERSONA_FIXTURES.FRONTEND_REACT!);
    const cvRes = await harness.apiFetch<{
      type: string;
      data: { summary: string; sections: Array<{ name: string; rewritten?: string }> };
    }>('/api/v1/skills/start', {
      method: 'POST',
      body: { skillName: 'tailor-resume', userJobId },
    });
    const clRes = await harness.apiFetch<{
      type: string;
      data: { letter: string; toneIndicator: string; personalisationHighlights: string[]; wordCount: number };
    }>('/api/v1/skills/start', {
      method: 'POST',
      body: { skillName: 'cover-letter', userJobId },
    });

    const cvCheck = assertCvSkillRules(cvRes.data.data);
    expect(cvCheck.clichesFound).toEqual([]);
    expect(cvCheck.violations).toEqual([]);

    const clCheck = assertCoverLetterRules(clRes.data.data, {
      candidateName: PERSONA_FIXTURES.FRONTEND_REACT!.candidateName,
      companyName: PERSONA_FIXTURES.FRONTEND_REACT!.company,
      roleTitle: PERSONA_FIXTURES.FRONTEND_REACT!.roleTitle,
    });
    expect(clCheck.clichesFound).toEqual([]);
    expect(clCheck.violations).toEqual([]);
    expect(clRes.data.data.letter).toMatch(/\b(organisation|programme|optimise|standardised)\b/i);
  });

  test('T1-F3-03 Cover letter 400–500 words, 3–5 paragraphs & Yours sincerely closing', async () => {
    const userJobId = await harness.resolveUserJobId(PERSONA_FIXTURES.FRONTEND_REACT!);
    const clRes = await harness.apiFetch<{
      type: string;
      data: {
        letter: string;
        toneIndicator: string;
        personalisationHighlights: string[];
        wordCount: number;
      };
    }>('/api/v1/skills/start', {
      method: 'POST',
      body: { skillName: 'cover-letter', userJobId },
    });
    expect(clRes.status).toBe(200);
    expect(clRes.data.type).toBe('RESULT');

    const check = assertCoverLetterRules(clRes.data.data, {
      candidateName: 'Orla Gallagher',
      companyName: 'TechWave Ireland',
      roleTitle: 'Senior Frontend Engineer (React)',
      expectedKeywords: ['React', 'TypeScript', 'Tailwind CSS'],
    });
    expect(check.violations).toEqual([]);
    expect(check.wordCount).toBeGreaterThanOrEqual(400);
    expect(check.wordCount).toBeLessThanOrEqual(500);
    expect(check.proseParagraphCount).toBeGreaterThanOrEqual(3);
    expect(check.proseParagraphCount).toBeLessThanOrEqual(5);
  });

  test('T1-F3-04 JD keyword alignment & acronym expansion', async () => {
    const javaPersona = PERSONA_FIXTURES.SENIOR_JAVA!;
    const pdfBuf = buildA4PdfBuffer(javaPersona.cvLines, { minBytes: 1500 });
    await harness.uploadCvBuffer('niamh-java-cv.pdf', 'application/pdf', pdfBuf);
    const userJobId = await harness.resolveUserJobId(javaPersona);

    const cvRes = await harness.apiFetch<{
      type: string;
      data: { summary: string; keywordsAdded: string[]; sections: Array<{ name: string; rewritten?: string }> };
    }>('/api/v1/skills/start', {
      method: 'POST',
      body: { skillName: 'tailor-resume', userJobId, forceRefresh: true },
    });
    expect(cvRes.data.type).toBe('RESULT');
    expect(cvRes.data.data.keywordsAdded.length).toBeGreaterThanOrEqual(3);

    const cvRuleCheck = assertCvSkillRules(cvRes.data.data, {
      expectedKeywords: ['Java 21', 'Spring Boot', 'Kafka', 'Kubernetes (K8s)'],
      minKeywordMatches: 3,
    });
    expect(cvRuleCheck.violations).toEqual([]);
    expect(JSON.stringify(cvRes.data.data)).toContain('Kubernetes (K8s)');
  });

  test('T1-F3-05 Anti-hallucination: employers, dates & degrees preserved', async () => {
    const javaPersona = PERSONA_FIXTURES.SENIOR_JAVA!;
    const pdfBuf = buildA4PdfBuffer(javaPersona.cvLines, { minBytes: 1500 });
    await harness.uploadCvBuffer('niamh-java-cv.pdf', 'application/pdf', pdfBuf);
    const userJobId = await harness.resolveUserJobId(javaPersona);

    const cvRes = await harness.apiFetch<{
      type: string;
      data: { summary: string; sections: Array<{ name: string; rewritten?: string }> };
    }>('/api/v1/skills/start', {
      method: 'POST',
      body: { skillName: 'tailor-resume', userJobId, forceRefresh: true },
    });
    const check = assertCvSkillRules(cvRes.data.data, {
      expectedEmployers: ['Hibernia FinTech', 'Liffey Banking Tech', 'Cork Enterprise Software'],
      forbiddenHallucinations: ['Scala'],
    });
    expect(check.violations).toEqual([]);
    const fullJson = JSON.stringify(cvRes.data.data);
    expect(fullJson).toContain('BEng Software Engineering');
    expect(fullJson).toContain('In Progress');
  });

  // ── F4: ATS Parseability & Structure ───────────────────────────────────────

  test('T1-F4-01 CV HTML zero layout tables & zero scripts/icons', async () => {
    const userJobId = await harness.resolveUserJobId(PERSONA_FIXTURES.FRONTEND_REACT!);
    await harness.apiFetch('/api/v1/skills/start', {
      method: 'POST',
      body: { skillName: 'tailor-resume', userJobId },
    });
    const previewRes = await harness.apiFetch<{ html: string }>(
      `/api/v1/skills/resume/${userJobId}/preview`,
    );
    const htmlInfo = inspectCvHtml(previewRes.data.html);
    expect(htmlInfo.tableCount).toBe(0);
    expect(htmlInfo.scriptCount).toBe(0);
    expect(htmlInfo.imgCount).toBe(0);
    expect(htmlInfo.svgCount).toBe(0);
    expect(htmlInfo.hasA4PageCss).toBe(true);
    expect(htmlInfo.hasMediaPrint).toBe(true);
    expect(htmlInfo.unresolvedPlaceholders).toEqual([]);
  });

  test('T1-F4-02 CV HTML standard headings & typography', async () => {
    const userJobId = await harness.resolveUserJobId(PERSONA_FIXTURES.FRONTEND_REACT!);
    await harness.apiFetch('/api/v1/skills/start', {
      method: 'POST',
      body: { skillName: 'tailor-resume', userJobId },
    });
    const previewRes = await harness.apiFetch<{ html: string }>(
      `/api/v1/skills/resume/${userJobId}/preview`,
    );
    const htmlInfo = inspectCvHtml(previewRes.data.html);
    expect(htmlInfo.headings.length).toBeGreaterThanOrEqual(4);
    expect(htmlInfo.invalidHeadings).toEqual([]);
    expect(htmlInfo.hasAtsSafeFont).toBe(true);
  });

  test('T1-F4-03 All candidate skills preserved (categorized + uncategorized)', async () => {
    const pdfBuf = buildA4PdfBuffer(BOUNDARY_CVS.MIXED_SKILLS, { minBytes: 1500 });
    await harness.uploadCvBuffer('mixed-skills.pdf', 'application/pdf', pdfBuf);
    const userJobId = await harness.resolveUserJobId(PERSONA_FIXTURES.FRONTEND_REACT!);

    await harness.apiFetch('/api/v1/skills/start', {
      method: 'POST',
      body: { skillName: 'tailor-resume', userJobId, forceRefresh: true },
    });
    const previewRes = await harness.apiFetch<{ html: string; tailoredMarkdown: string }>(
      `/api/v1/skills/resume/${userJobId}/preview`,
    );
    for (const skill of ['React', 'TypeScript', 'Tailwind CSS', 'Vite', 'Playwright']) {
      expect(previewRes.data.html).toContain(skill);
      expect(previewRes.data.tailoredMarkdown).toContain(skill);
    }
  });

  test('T1-F4-04 CV PDF A4 dimensions & clean text extraction', async () => {
    const userJobId = await harness.resolveUserJobId(PERSONA_FIXTURES.FRONTEND_REACT!);
    await harness.apiFetch('/api/v1/skills/start', {
      method: 'POST',
      body: { skillName: 'tailor-resume', userJobId },
    });
    const pdfRes = await harness.apiFetch(`/api/v1/skills/pdf/${userJobId}/resume`);
    const pdf = inspectPdfBuffer(pdfRes.buffer);
    expect(pdf.isValidPdfHeader).toBe(true);
    expect(pdf.isA4).toBe(true);
    expect(pdf.isUsLetter).toBe(false);
    expect(pdf.pageCount).toBeGreaterThanOrEqual(1);
    expect(pdf.pageCount).toBeLessThanOrEqual(2);
    expect(pdf.text.length).toBeGreaterThanOrEqual(300);
    expect(pdf.hasReplacementChars).toBe(false);
    expect(pdf.hasNullBytesInText).toBe(false);
    expect(pdf.text).toContain('Orla Gallagher');
    expect(pdf.text).toContain('EXPERIENCE');
  });

  test('T1-F4-05 CV DOCX A4 twips & clean XML text', async () => {
    const userJobId = await harness.resolveUserJobId(PERSONA_FIXTURES.FRONTEND_REACT!);
    await harness.apiFetch('/api/v1/skills/start', {
      method: 'POST',
      body: { skillName: 'tailor-resume', userJobId },
    });
    const docxRes = await harness.apiFetch(`/api/v1/skills/docx/${userJobId}/resume`);
    const docx = inspectDocxBuffer(docxRes.buffer);
    expect(docx.isValidZipMagic).toBe(true);
    expect(docx.hasContentTypes).toBe(true);
    expect(docx.hasDocumentXml).toBe(true);
    expect(docx.isA4).toBe(true);
    expect(docx.isUsLetter).toBe(false);
    expect(docx.marginsValid).toBe(true);
    expect(docx.hasReplacementChars).toBe(false);
    expect(docx.text).toContain('Orla Gallagher');
    expect(docx.text).toContain('SKILLS');
    expect(docx.text).toContain('EXPERIENCE');
  });

  // ── F5: Token Quota & Usage Display ────────────────────────────────────────

  test('T1-F5-01 Initial quota snapshot & NavUsagePills render', async ({ page }) => {
    await page.goto('/dashboard');
    const limits = await harness.getUsageLimits();
    expect(limits.aiTokens.limit).toBe(50_000);
    expect(limits.skillRuns.limit).toBe(5);

    const pills = await readNavUsagePills(page);
    expect(pills.tokensText).toContain('50k / 50k');
    expect(pills.skillsText).toContain('5 / 5');
  });

  test('T1-F5-02 Exact token & skill-run deduction on CV generation', async () => {
    await setMockLlmScenario({ scenario: 'normal', promptTokens: 1200, completionTokens: 800 });
    const limitsBefore = await harness.getUsageLimits();
    const userJobId = await harness.resolveUserJobId(PERSONA_FIXTURES.FRONTEND_REACT!);

    const res = await harness.apiFetch<{ type: string; tokensUsed?: number; data: { tokensUsed?: number } }>(
      '/api/v1/skills/start',
      { method: 'POST', body: { skillName: 'tailor-resume', userJobId } },
    );
    expect(res.data.type).toBe('RESULT');
    const reportedTokens = res.data.tokensUsed ?? res.data.data.tokensUsed;
    expect(reportedTokens).toBe(2000);

    const limitsAfter = await harness.getUsageLimits();
    expect(limitsAfter.aiTokens.used - limitsBefore.aiTokens.used).toBe(2000);
    expect(limitsBefore.aiTokens.remaining - limitsAfter.aiTokens.remaining).toBe(2000);
    expect(limitsAfter.skillRuns.used - limitsBefore.skillRuns.used).toBe(1);
    expect(limitsBefore.skillRuns.remaining - limitsAfter.skillRuns.remaining).toBe(1);
  });

  test('T1-F5-03 Exact token & skill-run deduction on Cover Letter generation', async () => {
    await setMockLlmScenario({ scenario: 'normal', promptTokens: 900, completionTokens: 600 });
    const limitsBefore = await harness.getUsageLimits();
    const userJobId = await harness.resolveUserJobId(PERSONA_FIXTURES.FRONTEND_REACT!);

    const res = await harness.apiFetch<{ type: string; tokensUsed?: number; data: { tokensUsed?: number } }>(
      '/api/v1/skills/start',
      { method: 'POST', body: { skillName: 'cover-letter', userJobId } },
    );
    expect(res.data.type).toBe('RESULT');
    const reportedTokens = res.data.tokensUsed ?? res.data.data.tokensUsed;
    expect(reportedTokens).toBe(1500);

    const limitsAfter = await harness.getUsageLimits();
    expect(limitsAfter.aiTokens.used - limitsBefore.aiTokens.used).toBe(1500);
    expect(limitsBefore.aiTokens.remaining - limitsAfter.aiTokens.remaining).toBe(1500);
    expect(limitsAfter.skillRuns.used - limitsBefore.skillRuns.used).toBe(1);
  });

  test('T1-F5-04 Token usage clearly displayed in UI panels', async ({ page }) => {
    await setMockLlmScenario({ scenario: 'normal', promptTokens: 1200, completionTokens: 800 });
    const userJobId = await harness.resolveUserJobId(PERSONA_FIXTURES.FRONTEND_REACT!);
    await openJobSkillsTab(page, userJobId);

    await clickSkillCard(page, 'Tailor My CV');
    await waitForSkillModal(page);
    const modal = page.locator('[data-testid="job-skill-modal"]');
    await expect(modal.getByText(/2k tokens used to generate this/i)).toBeVisible({ timeout: 20_000 });
    await modal.getByRole('button', { name: 'Close' }).click();

    await setMockLlmScenario({ scenario: 'normal', promptTokens: 900, completionTokens: 600 });
    await clickSkillCard(page, 'Cover Letter');
    await waitForSkillModal(page);
    await expect(modal.getByText(/2k tokens used to generate this/i)).toBeVisible({ timeout: 20_000 });
  });

  test('T1-F5-05 NavUsagePills auto-refreshes after skill completion', async ({ page }) => {
    await setMockLlmScenario({ scenario: 'normal', promptTokens: 1200, completionTokens: 800 });
    const userJobId = await harness.resolveUserJobId(PERSONA_FIXTURES.FRONTEND_REACT!);
    await openJobSkillsTab(page, userJobId);

    const beforePills = await readNavUsagePills(page);
    expect(beforePills.tokensText).toContain('50k / 50k');
    expect(beforePills.skillsText).toContain('5 / 5');

    await clickSkillCard(page, 'Cover Letter');
    await waitForSkillModal(page);
    await expect(page.getByText(/Professional & Direct/i)).toBeVisible({ timeout: 20_000 });

    await expect
      .poll(async () => (await readNavUsagePills(page)).tokensText)
      .toContain('48k / 50k');
    await expect
      .poll(async () => (await readNavUsagePills(page)).skillsText)
      .toContain('4 / 5');
  });
});
