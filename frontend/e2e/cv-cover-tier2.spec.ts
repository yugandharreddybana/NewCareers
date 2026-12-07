import { expect, test } from '@playwright/test';
import crypto from 'node:crypto';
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
  openJobSkillsTab,
  resetMockLlm,
  setMockLlmScenario,
  waitForSkillModal,
} from './helpers/skills-fixtures';

async function assertZeroTokensAndRunsDeducted(
  harness: SkillsE2EHarness,
  limitsBefore: Awaited<ReturnType<SkillsE2EHarness['getUsageLimits']>>,
  tokensBefore: Awaited<ReturnType<SkillsE2EHarness['getUsageTokens']>>,
): Promise<void> {
  const limitsAfter = await harness.getUsageLimits();
  const tokensAfter = await harness.getUsageTokens();
  expect(limitsAfter.aiTokens.used).toBe(limitsBefore.aiTokens.used);
  expect(limitsAfter.aiTokens.remaining).toBe(limitsBefore.aiTokens.remaining);
  expect(limitsAfter.skillRuns.used).toBe(limitsBefore.skillRuns.used);
  expect(limitsAfter.skillRuns.remaining).toBe(limitsBefore.skillRuns.remaining);
  expect(tokensAfter.totalTokens).toBe(tokensBefore.totalTokens);
}

test.describe('Tier 2 — Boundary & Corner Cases (29 Cases: F1–F5)', () => {
  let harness: SkillsE2EHarness;

  test.beforeEach(async ({ page }) => {
    await resetMockLlm();
    harness = new SkillsE2EHarness(page);
    await harness.init();
  });

  // ── F1: CV Generation Faults & Boundaries (8 Cases) ────────────────────────

  test('T2-F1-01 LLM upstream timeout (tailor-resume) deducts 0 tokens & 0 runs', async ({ page }) => {
    if (harness.mode === 'mock') harness.llmTimeoutMs = 1500;
    await setMockLlmScenario({ scenario: 'timeout_delay', delayMs: 8000, promptTokens: 1400, completionTokens: 900 });

    const limitsBefore = await harness.getUsageLimits();
    const tokensBefore = await harness.getUsageTokens();
    const userJobId = await harness.resolveUserJobId(PERSONA_FIXTURES.FRONTEND_REACT!);

    await openJobSkillsTab(page, userJobId);
    await clickSkillCard(page, 'Tailor My CV');
    await waitForSkillModal(page);

    const modal = page.locator('[data-testid="job-skill-modal"]');
    const errorPara = modal.locator('div.bg-red-50 p.text-red-700, div.dark\\:bg-red-950 p');
    await expect(errorPara.first()).toBeVisible({ timeout: 30_000 });
    const msg = (await errorPara.first().innerText()).trim();
    expect(msg.length).toBeGreaterThan(5);
    expect(msg).not.toMatch(/exception|stack|nullpointer|java\.|org\.springframework/i);

    await assertZeroTokensAndRunsDeducted(harness, limitsBefore, tokensBefore);
  });

  test('T2-F1-02 LLM HTTP 429 overload (tailor-resume) deducts 0 tokens & 0 runs', async () => {
    await setMockLlmScenario({ scenario: 'rate_limit_429', promptTokens: 1200, completionTokens: 800 });
    const limitsBefore = await harness.getUsageLimits();
    const tokensBefore = await harness.getUsageTokens();
    const userJobId = await harness.resolveUserJobId(PERSONA_FIXTURES.FRONTEND_REACT!);

    const res = await harness.apiFetch<{ type?: string; errorMessage?: string; error?: string; tokensUsed?: number }>(
      '/api/v1/skills/start',
      { method: 'POST', body: { skillName: 'tailor-resume', userJobId } },
    );
    expect([200, 429, 503]).toContain(res.status);
    if (res.status === 200) {
      expect(res.data.type).toBe('ERROR');
      expect(res.data.tokensUsed ?? 0).toBe(0);
    }
    await assertZeroTokensAndRunsDeducted(harness, limitsBefore, tokensBefore);
  });

  test('T2-F1-03 LLM HTTP 500/503 failure (tailor-resume) returns user-safe error & deducts 0', async ({ page }) => {
    await setMockLlmScenario({ scenario: 'server_503', promptTokens: 1200, completionTokens: 800 });
    const limitsBefore = await harness.getUsageLimits();
    const tokensBefore = await harness.getUsageTokens();
    const userJobId = await harness.resolveUserJobId(PERSONA_FIXTURES.FRONTEND_REACT!);

    await openJobSkillsTab(page, userJobId);
    await clickSkillCard(page, 'Tailor My CV');
    await waitForSkillModal(page);

    const modal = page.locator('[data-testid="job-skill-modal"]');
    const errorBox = modal.locator('p.text-red-700, p.dark\\:text-red-300').first();
    await expect(errorBox).toBeVisible({ timeout: 20_000 });
    const text = await errorBox.innerText();
    expect(text).not.toMatch(/stacktrace|exception|503 service|com\.careerops/i);

    await assertZeroTokensAndRunsDeducted(harness, limitsBefore, tokensBefore);
  });

  test('T2-F1-04 Empty LLM content / reasoning exhaustion deducts 0 tokens & 0 runs', async () => {
    await setMockLlmScenario({
      scenario: 'empty_content',
      promptTokens: 1500,
      completionTokens: 8192,
    });
    const limitsBefore = await harness.getUsageLimits();
    const tokensBefore = await harness.getUsageTokens();
    const userJobId = await harness.resolveUserJobId(PERSONA_FIXTURES.FRONTEND_REACT!);

    const res = await harness.apiFetch<{ type: string; tokensUsed?: number; errorMessage?: string }>(
      '/api/v1/skills/start',
      { method: 'POST', body: { skillName: 'tailor-resume', userJobId } },
    );
    expect(res.status).toBe(200);
    expect(res.data.type).toBe('ERROR');
    expect(res.data.tokensUsed ?? 0).toBe(0);

    await assertZeroTokensAndRunsDeducted(harness, limitsBefore, tokensBefore);
  });

  test('T2-F1-05 Malformed JSON from LLM (tailor-resume) deducts 0 tokens & 0 runs', async () => {
    await setMockLlmScenario({
      scenario: 'malformed_json',
      promptTokens: 1000,
      completionTokens: 500,
    });
    const limitsBefore = await harness.getUsageLimits();
    const tokensBefore = await harness.getUsageTokens();
    const userJobId = await harness.resolveUserJobId(PERSONA_FIXTURES.FRONTEND_REACT!);

    const res = await harness.apiFetch<{ type: string; tokensUsed?: number }>(
      '/api/v1/skills/start',
      { method: 'POST', body: { skillName: 'tailor-resume', userJobId } },
    );
    expect(res.status).toBe(200);
    expect(res.data.type).toBe('ERROR');
    expect(res.data.tokensUsed ?? 0).toBe(0);

    await assertZeroTokensAndRunsDeducted(harness, limitsBefore, tokensBefore);
  });

  test('T2-F1-06 Quality gate rejection (echo unchanged) deducts 0 tokens & 0 runs', async () => {
    await setMockLlmScenario({
      scenario: 'quality_echo_unchanged',
      promptTokens: 1100,
      completionTokens: 700,
    });
    const limitsBefore = await harness.getUsageLimits();
    const tokensBefore = await harness.getUsageTokens();
    const userJobId = await harness.resolveUserJobId(PERSONA_FIXTURES.FRONTEND_REACT!);

    const res = await harness.apiFetch<{ type: string; tokensUsed?: number; errorMessage?: string }>(
      '/api/v1/skills/start',
      { method: 'POST', body: { skillName: 'tailor-resume', userJobId } },
    );
    expect(res.status).toBe(200);
    expect(res.data.type).toBe('ERROR');
    expect(res.data.tokensUsed ?? 0).toBe(0);

    await assertZeroTokensAndRunsDeducted(harness, limitsBefore, tokensBefore);
  });

  test('T2-F1-07 Missing active CV returns PROFILE_INCOMPLETE & deducts 0 tokens', async ({ page }) => {
    await harness.createIsolatedUser({ skipDefaultCv: true });
    const limitsBefore = await harness.getUsageLimits();
    const tokensBefore = await harness.getUsageTokens();
    const userJobId = await harness.resolveUserJobId(PERSONA_FIXTURES.FRONTEND_REACT!);

    const apiRes = await harness.apiFetch<{ type: string; missingFields?: string[] }>(
      '/api/v1/skills/start',
      { method: 'POST', body: { skillName: 'tailor-resume', userJobId } },
    );
    expect(apiRes.status).toBe(200);
    expect(apiRes.data.type).toBe('PROFILE_INCOMPLETE');
    expect((apiRes.data.missingFields ?? []).length).toBeGreaterThan(0);

    await openJobSkillsTab(page, userJobId);
    await clickSkillCard(page, 'Tailor My CV');
    await waitForSkillModal(page);
    await expect(page.getByText(/Complete your profile to run/i)).toBeVisible({ timeout: 15_000 });

    await assertZeroTokensAndRunsDeducted(harness, limitsBefore, tokensBefore);
  });

  test('T2-F1-08 Oversized CV (>5 MB rejected 413) & huge valid CV (~25KB) succeeds', async () => {
    const oversized = Buffer.concat([
      Buffer.from('%PDF-1.4\n'),
      Buffer.alloc(5.2 * 1024 * 1024, 0x41),
    ]);
    const bigRes = await harness.uploadCvBuffer('too-big.pdf', 'application/pdf', oversized);
    expect(bigRes.status).toBe(413);

    const hugeLines: string[] = [...PERSONA_FIXTURES.FRONTEND_REACT!.cvLines];
    for (let i = 1; i <= 260; i += 1) {
      hugeLines.push(
        `- Delivered production module ${i} using React, TypeScript, and Tailwind CSS with 99.9% uptime and full WCAG compliance.`,
      );
    }
    const hugePdf = buildA4PdfBuffer(hugeLines);
    const uploadRes = await harness.uploadCvBuffer('dense-25kb-cv.pdf', 'application/pdf', hugePdf);
    expect(uploadRes.status).toBe(201);

    await setMockLlmScenario({ scenario: 'normal', promptTokens: 2500, completionTokens: 1100 });
    const limitsBefore = await harness.getUsageLimits();
    const userJobId = await harness.resolveUserJobId(PERSONA_FIXTURES.FRONTEND_REACT!);
    const runRes = await harness.apiFetch<{ type: string; tokensUsed?: number; data: { tokensUsed?: number } }>(
      '/api/v1/skills/start',
      { method: 'POST', body: { skillName: 'tailor-resume', userJobId, forceRefresh: true } },
    );
    expect(runRes.status).toBe(200);
    expect(runRes.data.type).toBe('RESULT');
    const limitsAfter = await harness.getUsageLimits();
    expect(limitsAfter.aiTokens.used - limitsBefore.aiTokens.used).toBe(3600);
  });

  // ── F2: Cover Letter Faults & Boundaries (5 Cases) ─────────────────────────

  test('T2-F2-01 LLM timeout (cover-letter) shows user-safe error & deducts 0 tokens', async ({ page }) => {
    if (harness.mode === 'mock') harness.llmTimeoutMs = 1500;
    await setMockLlmScenario({ scenario: 'timeout_delay', delayMs: 8000, promptTokens: 900, completionTokens: 600 });

    const limitsBefore = await harness.getUsageLimits();
    const tokensBefore = await harness.getUsageTokens();
    const userJobId = await harness.resolveUserJobId(PERSONA_FIXTURES.FRONTEND_REACT!);

    await openJobSkillsTab(page, userJobId);
    await clickSkillCard(page, 'Cover Letter');
    await waitForSkillModal(page);

    const modal = page.locator('[data-testid="job-skill-modal"]');
    const errorBox = modal.locator('p.text-red-700, p.dark\\:text-red-300').first();
    await expect(errorBox).toBeVisible({ timeout: 30_000 });
    const text = await errorBox.innerText();
    expect(text).not.toMatch(/AxiosError|stack|exception/i);

    await assertZeroTokensAndRunsDeducted(harness, limitsBefore, tokensBefore);
  });

  test('T2-F2-02 LLM HTTP 429 / 503 (cover-letter) deducts 0 tokens & 0 runs', async () => {
    await setMockLlmScenario({ scenario: 'rate_limit_429', promptTokens: 900, completionTokens: 600 });
    const limitsBefore = await harness.getUsageLimits();
    const tokensBefore = await harness.getUsageTokens();
    const userJobId = await harness.resolveUserJobId(PERSONA_FIXTURES.FRONTEND_REACT!);

    const res429 = await harness.apiFetch<{ type?: string; tokensUsed?: number }>('/api/v1/skills/start', {
      method: 'POST',
      body: { skillName: 'cover-letter', userJobId },
    });
    expect([200, 429]).toContain(res429.status);
    if (res429.status === 200) expect(res429.data.type).toBe('ERROR');

    await setMockLlmScenario({ scenario: 'server_503' });
    const res503 = await harness.apiFetch<{ type?: string; tokensUsed?: number }>('/api/v1/skills/start', {
      method: 'POST',
      body: { skillName: 'cover-letter', userJobId },
    });
    expect([200, 503]).toContain(res503.status);
    if (res503.status === 200) expect(res503.data.type).toBe('ERROR');

    await assertZeroTokensAndRunsDeducted(harness, limitsBefore, tokensBefore);
  });

  test('T2-F2-03 Empty content or malformed JSON (cover-letter) deducts 0 tokens', async () => {
    const limitsBefore = await harness.getUsageLimits();
    const tokensBefore = await harness.getUsageTokens();
    const userJobId = await harness.resolveUserJobId(PERSONA_FIXTURES.FRONTEND_REACT!);

    await setMockLlmScenario({ scenario: 'empty_content', promptTokens: 900, completionTokens: 4000 });
    const emptyRes = await harness.apiFetch<{ type: string; tokensUsed?: number }>('/api/v1/skills/start', {
      method: 'POST',
      body: { skillName: 'cover-letter', userJobId },
    });
    expect(emptyRes.status).toBe(200);
    expect(emptyRes.data.type).toBe('ERROR');
    expect(emptyRes.data.tokensUsed ?? 0).toBe(0);

    await setMockLlmScenario({ scenario: 'malformed_json', promptTokens: 900, completionTokens: 400 });
    const badJsonRes = await harness.apiFetch<{ type: string; tokensUsed?: number }>('/api/v1/skills/start', {
      method: 'POST',
      body: { skillName: 'cover-letter', userJobId },
    });
    expect(badJsonRes.status).toBe(200);
    expect(badJsonRes.data.type).toBe('ERROR');
    expect(badJsonRes.data.tokensUsed ?? 0).toBe(0);

    await assertZeroTokensAndRunsDeducted(harness, limitsBefore, tokensBefore);
  });

  test('T2-F2-04 Missing active CV when running cover-letter returns PROFILE_INCOMPLETE & 0 tokens', async () => {
    await harness.createIsolatedUser({ skipDefaultCv: true });
    const limitsBefore = await harness.getUsageLimits();
    const tokensBefore = await harness.getUsageTokens();
    const userJobId = await harness.resolveUserJobId(PERSONA_FIXTURES.FRONTEND_REACT!);

    const res = await harness.apiFetch<{ type: string; missingFields?: string[]; tokensUsed?: number }>(
      '/api/v1/skills/start',
      { method: 'POST', body: { skillName: 'cover-letter', userJobId } },
    );
    expect(res.status).toBe(200);
    expect(res.data.type).toBe('PROFILE_INCOMPLETE');
    expect(res.data.tokensUsed ?? 0).toBe(0);

    await assertZeroTokensAndRunsDeducted(harness, limitsBefore, tokensBefore);
  });

  test('T2-F2-05 Empty/blank JD fails cleanly with 0 tokens & 0 skill runs deducted', async () => {
    test.skip(harness.mode === 'fullstack', 'Fullstack JobsController does not expose custom empty-JD job creation');
    const emptyJobId = crypto.randomUUID();
    harness.setMockJob({
      userJobId: emptyJobId,
      title: 'Empty JD Role',
      company: 'TestCorp',
      description: 'N/A',
    });

    const limitsBefore = await harness.getUsageLimits();
    const tokensBefore = await harness.getUsageTokens();

    const cvRes = await harness.apiFetch<{ type: string; tokensUsed?: number }>('/api/v1/skills/start', {
      method: 'POST',
      body: { skillName: 'tailor-resume', userJobId: emptyJobId },
    });
    expect(cvRes.status).toBe(200);
    expect(cvRes.data.type).toBe('ERROR');

    const clRes = await harness.apiFetch<{ type: string; tokensUsed?: number }>('/api/v1/skills/start', {
      method: 'POST',
      body: { skillName: 'cover-letter', userJobId: emptyJobId },
    });
    expect(clRes.status).toBe(200);
    expect(clRes.data.type).toBe('ERROR');

    await assertZeroTokensAndRunsDeducted(harness, limitsBefore, tokensBefore);
  });

  // ── F3: JD Alignment & Skill Rules Boundaries (5 Cases) ────────────────────

  test('T2-F3-01 Unicode & XML special characters preserved cleanly across HTML, PDF & DOCX', async () => {
    await harness.createIsolatedUser({ name: "Seán Ó'Connor" });
    const unicodePdf = buildA4PdfBuffer(BOUNDARY_CVS.UNICODE_SPECIAL, { minBytes: 1500 });
    await harness.uploadCvBuffer('sean-cv.pdf', 'application/pdf', unicodePdf);

    const unicodeJobId = crypto.randomUUID();
    if (harness.mode === 'mock') {
      harness.setMockJob({
        userJobId: unicodeJobId,
        title: 'C++ & C# <Lead> Engineer',
        company: 'Dublin Quant Systems',
        description: 'C++ & C# <Lead> — €90k–€110k low-latency systems architecture in Dublin.',
      });
    }
    const targetJobId =
      harness.mode === 'mock' ? unicodeJobId : await harness.resolveUserJobId(PERSONA_FIXTURES.SWE_BACKEND!);

    await setMockLlmScenario({ scenario: 'normal', candidateName: "Seán Ó'Connor" });
    const cvRes = await harness.apiFetch<{ type: string }>('/api/v1/skills/start', {
      method: 'POST',
      body: { skillName: 'tailor-resume', userJobId: targetJobId, forceRefresh: true },
    });
    expect(cvRes.data.type).toBe('RESULT');

    const clRes = await harness.apiFetch<{ type: string; data: { letter: string } }>('/api/v1/skills/start', {
      method: 'POST',
      body: { skillName: 'cover-letter', userJobId: targetJobId },
    });
    expect(clRes.data.type).toBe('RESULT');

    const preview = await harness.apiFetch<{ html: string }>(`/api/v1/skills/resume/${targetJobId}/preview`);
    expect(preview.status).toBe(200);
    expect(preview.data.html).toContain("Seán Ó&#39;Connor");
    expect(preview.data.html).toContain('C++ &amp; C#');

    const pdfRes = await harness.apiFetch(`/api/v1/skills/pdf/${targetJobId}/resume`);
    const pdf = inspectPdfBuffer(pdfRes.buffer);
    expect(pdf.isValidPdfHeader).toBe(true);
    expect(pdf.hasReplacementChars).toBe(false);
    expect(pdf.text).toContain("Seán Ó'Connor");

    const docxRes = await harness.apiFetch(`/api/v1/skills/docx/${targetJobId}/resume`);
    const docx = inspectDocxBuffer(docxRes.buffer);
    expect(docx.isValidZipMagic).toBe(true);
    expect(docx.hasReplacementChars).toBe(false);
    expect(docx.text).toContain("Seán Ó'Connor");
    expect(docx.text).toContain('C++');
  });

  test('T2-F3-02 Placeholder leakage & single-block cover letter normalized cleanly', async () => {
    await setMockLlmScenario({
      scenario: 'placeholder_leakage',
      candidateName: 'Orla Gallagher',
      currentCompany: 'Emerald Cloud Systems',
    });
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

    const letter = clRes.data.data.letter;
    expect(letter).not.toMatch(/\[Your Name\]|\[Current Company\]|\[Candidate Name\]/i);
    expect(letter).toContain('Emerald Cloud Systems');
    expect(letter).toContain('Orla Gallagher');

    const check = assertCoverLetterRules(clRes.data.data, {
      candidateName: 'Orla Gallagher',
      companyName: 'TechWave Ireland',
      roleTitle: 'Senior Frontend Engineer (React)',
    });
    expect(check.violations).toEqual([]);
  });

  test('T2-F3-03 Summary sentence count boundary (2 sentences & 5 sentences) triggers warning', async () => {
    const userJobId = await harness.resolveUserJobId(PERSONA_FIXTURES.FRONTEND_REACT!);

    await setMockLlmScenario({ scenario: 'short_summary_2_sentences' });
    const shortRes = await harness.apiFetch<{
      type: string;
      data: { summary: string; warnings?: string[] };
    }>('/api/v1/skills/start', {
      method: 'POST',
      body: { skillName: 'tailor-resume', userJobId, forceRefresh: true },
    });
    expect(shortRes.data.type).toBe('RESULT');
    const shortRule = assertCvSkillRules(shortRes.data.data, { requireExactThreeSentences: true });
    expect(shortRule.sentenceCount).toBe(2);
    expect(shortRule.violations.length).toBeGreaterThan(0);
    expect((shortRes.data.data.warnings ?? []).length).toBeGreaterThan(0);

    await setMockLlmScenario({ scenario: 'long_summary_5_sentences' });
    const longRes = await harness.apiFetch<{
      type: string;
      data: { summary: string; warnings?: string[] };
    }>('/api/v1/skills/start', {
      method: 'POST',
      body: { skillName: 'tailor-resume', userJobId, forceRefresh: true },
    });
    expect(longRes.data.type).toBe('RESULT');
    const longRule = assertCvSkillRules(longRes.data.data, { requireExactThreeSentences: true });
    expect(longRule.sentenceCount).toBe(5);
    expect(longRule.violations.length).toBeGreaterThan(0);
    expect((longRes.data.data.warnings ?? []).length).toBeGreaterThan(0);
  });

  test('T2-F3-04 Disallowed/corrupt file upload (.txt disguised as .pdf) rejected 415 without altering active CV', async () => {
    const beforeList = await harness.apiFetch<Array<{ id: string; active: boolean; fileName: string }>>('/api/v1/cv');
    const activeBefore = beforeList.data.find(c => c.active);
    expect(activeBefore).toBeDefined();

    const fakePdf = Buffer.from('This is plain text pretending to be a PDF resume.', 'utf8');
    const uploadRes = await harness.uploadCvBuffer('fake.pdf', 'application/pdf', fakePdf);
    expect(uploadRes.status).toBe(415);

    const afterList = await harness.apiFetch<Array<{ id: string; active: boolean; fileName: string }>>('/api/v1/cv');
    const activeAfter = afterList.data.find(c => c.active);
    expect(activeAfter?.id).toBe(activeBefore?.id);
  });

  test('T2-F3-05 Zero-hallucination gap: unheld JD skill (Rust) is not fabricated into CV or Cover Letter', async () => {
    const gapPdf = buildA4PdfBuffer(BOUNDARY_CVS.GAP_NO_RUST, { minBytes: 1500 });
    await harness.uploadCvBuffer('gap-no-rust.pdf', 'application/pdf', gapPdf);

    const gapJobId = crypto.randomUUID();
    if (harness.mode === 'mock') {
      harness.setMockJob({
        userJobId: gapJobId,
        title: 'Senior Backend Platform Engineer',
        company: 'Celtic Cloud',
        description: 'Require Java, Spring Boot, Microservices, and Rust systems knowledge.',
      });
    }
    const targetJobId =
      harness.mode === 'mock' ? gapJobId : await harness.resolveUserJobId(PERSONA_FIXTURES.SWE_BACKEND!);

    const cvRes = await harness.apiFetch<{
      type: string;
      data: {
        summary: string;
        sections: Array<{ name: string; rewritten?: string }>;
        warnings?: string[];
      };
    }>('/api/v1/skills/start', {
      method: 'POST',
      body: { skillName: 'tailor-resume', userJobId: targetJobId, forceRefresh: true },
    });
    expect(cvRes.data.type).toBe('RESULT');
    const cvCheck = assertCvSkillRules(cvRes.data.data, {
      expectedEmployers: ['Emerald Cloud Systems', 'Shannon Payments'],
      forbiddenHallucinations: ['Rust'],
    });
    expect(cvCheck.violations).toEqual([]);

    const clRes = await harness.apiFetch<{
      type: string;
      data: { letter: string; toneIndicator: string; personalisationHighlights: string[]; wordCount: number };
    }>('/api/v1/skills/start', {
      method: 'POST',
      body: { skillName: 'cover-letter', userJobId: targetJobId },
    });
    expect(clRes.data.type).toBe('RESULT');
    const clCheck = assertCoverLetterRules(clRes.data.data, {
      candidateName: 'Orla Gallagher',
      companyName: 'Celtic Cloud',
      roleTitle: 'Senior Backend Platform Engineer',
      forbiddenHallucinations: ['Rust'],
    });
    expect(clCheck.violations).toEqual([]);
  });

  // ── F4: ATS Structure Boundaries (5 Cases) ─────────────────────────────────

  test('T2-F4-01 Unstructured plain CV (no markdown ## headings) parses & exports cleanly', async () => {
    const plainPdf = buildA4PdfBuffer(BOUNDARY_CVS.PLAIN_UNSTRUCTURED, { minBytes: 1500 });
    await harness.uploadCvBuffer('plain-unstructured.pdf', 'application/pdf', plainPdf);
    const userJobId = await harness.resolveUserJobId(PERSONA_FIXTURES.FRONTEND_REACT!);

    const res = await harness.apiFetch<{ type: string }>('/api/v1/skills/start', {
      method: 'POST',
      body: { skillName: 'tailor-resume', userJobId, forceRefresh: true },
    });
    expect(res.data.type).toBe('RESULT');

    const preview = await harness.apiFetch<{ html: string }>(`/api/v1/skills/resume/${userJobId}/preview`);
    const html = inspectCvHtml(preview.data.html);
    expect(html.tableCount).toBe(0);
    expect(html.headings.length).toBeGreaterThanOrEqual(4);
    expect(html.invalidHeadings).toEqual([]);

    const pdfRes = await harness.apiFetch(`/api/v1/skills/pdf/${userJobId}/resume`);
    const pdf = inspectPdfBuffer(pdfRes.buffer);
    expect(pdf.isA4).toBe(true);
    expect(pdf.text).toContain('Emerald Cloud Systems');

    const docxRes = await harness.apiFetch(`/api/v1/skills/docx/${userJobId}/resume`);
    const docx = inspectDocxBuffer(docxRes.buffer);
    expect(docx.isA4).toBe(true);
    expect(docx.text).toContain('EXPERIENCE');
  });

  test('T2-F4-02 Mixed categorized + uncategorized skills lines all appear in HTML & PDF', async () => {
    const mixedPdf = buildA4PdfBuffer(BOUNDARY_CVS.MIXED_SKILLS, { minBytes: 1500 });
    await harness.uploadCvBuffer('mixed-skills.pdf', 'application/pdf', mixedPdf);
    const userJobId = await harness.resolveUserJobId(PERSONA_FIXTURES.FRONTEND_REACT!);

    await harness.apiFetch('/api/v1/skills/start', {
      method: 'POST',
      body: { skillName: 'tailor-resume', userJobId, forceRefresh: true },
    });
    const preview = await harness.apiFetch<{ html: string }>(`/api/v1/skills/resume/${userJobId}/preview`);
    const pdfRes = await harness.apiFetch(`/api/v1/skills/pdf/${userJobId}/resume`);
    const pdf = inspectPdfBuffer(pdfRes.buffer);

    for (const skill of ['Java', 'Python', 'Docker', 'Kafka']) {
      expect(preview.data.html).toContain(skill);
      expect(pdf.text).toContain(skill);
    }
  });

  test('T2-F4-03 PDF/DOCX export requested before skill run returns 404 & 0 tokens', async () => {
    const limitsBefore = await harness.getUsageLimits();
    const tokensBefore = await harness.getUsageTokens();
    const userJobId = await harness.resolveUserJobId(PERSONA_FIXTURES.FRONTEND_REACT!);

    const pdfResume = await harness.apiFetch(`/api/v1/skills/pdf/${userJobId}/resume`);
    expect(pdfResume.status).toBe(404);

    const docxResume = await harness.apiFetch(`/api/v1/skills/docx/${userJobId}/resume`);
    expect(docxResume.status).toBe(404);

    const pdfCover = await harness.apiFetch(`/api/v1/skills/pdf/${userJobId}/cover-letter`);
    expect(pdfCover.status).toBe(404);

    await assertZeroTokensAndRunsDeducted(harness, limitsBefore, tokensBefore);
  });

  test('T2-F4-04 Long multi-role CV (4+ jobs) preserves all employers cleanly across PDF & DOCX', async () => {
    const multiPdf = buildA4PdfBuffer(BOUNDARY_CVS.MULTI_ROLE_FOUR, { minBytes: 1600 });
    await harness.uploadCvBuffer('multi-role-4.pdf', 'application/pdf', multiPdf);
    const userJobId = await harness.resolveUserJobId(PERSONA_FIXTURES.FRONTEND_REACT!);

    const res = await harness.apiFetch<{ type: string }>('/api/v1/skills/start', {
      method: 'POST',
      body: { skillName: 'tailor-resume', userJobId, forceRefresh: true },
    });
    expect(res.data.type).toBe('RESULT');

    const expectedEmployers = [
      'NorthStar Payments',
      'Emerald Cloud Systems',
      'Liffey Digital',
      'Shannon Web Studio',
    ];
    const pdfRes = await harness.apiFetch(`/api/v1/skills/pdf/${userJobId}/resume`);
    const pdf = inspectPdfBuffer(pdfRes.buffer);
    expect(pdf.isA4).toBe(true);
    expect(pdf.pageCount).toBeLessThanOrEqual(2);
    for (const emp of expectedEmployers) {
      expect(pdf.text).toContain(emp);
    }

    const docxRes = await harness.apiFetch(`/api/v1/skills/docx/${userJobId}/resume`);
    const docx = inspectDocxBuffer(docxRes.buffer);
    expect(docx.isA4).toBe(true);
    for (const emp of expectedEmployers) {
      expect(docx.text).toContain(emp);
    }
  });

  test('T2-F4-05 Cross-user isolation blocks User B from User A preview/PDF/DOCX', async () => {
    const userA = await harness.createIsolatedUser({ name: 'User Alpha' });
    const jobA =
      harness.mode === 'mock'
        ? PERSONA_FIXTURES.FRONTEND_REACT!.userJobId
        : await harness.resolveUserJobId(PERSONA_FIXTURES.FRONTEND_REACT!);

    await harness.apiFetch('/api/v1/skills/start', {
      method: 'POST',
      body: { skillName: 'tailor-resume', userJobId: jobA },
    });
    await harness.apiFetch('/api/v1/skills/start', {
      method: 'POST',
      body: { skillName: 'cover-letter', userJobId: jobA },
    });

    // Switch to isolated User B
    const userB = await harness.createIsolatedUser({ name: 'User Beta' });
    expect(userB.userId).not.toBe(userA.userId);

    const previewB = await harness.apiFetch(`/api/v1/skills/resume/${jobA}/preview`);
    expect([204, 404]).toContain(previewB.status);

    const pdfResumeB = await harness.apiFetch(`/api/v1/skills/pdf/${jobA}/resume`);
    expect(pdfResumeB.status).toBe(404);

    const docxResumeB = await harness.apiFetch(`/api/v1/skills/docx/${jobA}/resume`);
    expect(docxResumeB.status).toBe(404);

    const pdfCoverB = await harness.apiFetch(`/api/v1/skills/pdf/${jobA}/cover-letter`);
    expect(pdfCoverB.status).toBe(404);
  });

  // ── F5: Token & Quota Boundaries (6 Cases) ─────────────────────────────────

  test('T2-F5-01 Daily AI token budget exhausted blocks generation & deducts 0 extra tokens', async () => {
    await setMockLlmScenario({ scenario: 'normal', promptTokens: 30_000, completionTokens: 20_000 });
    const userJobId = await harness.resolveUserJobId(PERSONA_FIXTURES.FRONTEND_REACT!);

    const firstRun = await harness.apiFetch<{ type: string }>('/api/v1/skills/start', {
      method: 'POST',
      body: { skillName: 'tailor-resume', userJobId },
    });
    expect(firstRun.data.type).toBe('RESULT');

    const limitsBefore = await harness.getUsageLimits();
    const tokensBefore = await harness.getUsageTokens();
    expect(limitsBefore.aiTokens.remaining).toBe(0);

    const blockedCl = await harness.apiFetch<{ type: string; errorMessage?: string; tokensUsed?: number }>(
      '/api/v1/skills/start',
      { method: 'POST', body: { skillName: 'cover-letter', userJobId } },
    );
    expect(blockedCl.status).toBe(200);
    expect(blockedCl.data.type).toBe('ERROR');
    expect(blockedCl.data.errorMessage).toMatch(/daily token budget/i);
    expect(blockedCl.data.tokensUsed ?? 0).toBe(0);

    const blockedCv = await harness.apiFetch<{ type: string; errorMessage?: string; tokensUsed?: number }>(
      '/api/v1/skills/start',
      { method: 'POST', body: { skillName: 'tailor-resume', userJobId, forceRefresh: true } },
    );
    expect(blockedCv.status).toBe(200);
    expect(blockedCv.data.type).toBe('ERROR');
    expect(blockedCv.data.tokensUsed ?? 0).toBe(0);

    await assertZeroTokensAndRunsDeducted(harness, limitsBefore, tokensBefore);
  });

  test('T2-F5-02 Monthly skill-run limit exhausted (FREE 5/5) returns 402 PLAN_LIMIT_EXCEEDED', async () => {
    const userJobId = await harness.resolveUserJobId(PERSONA_FIXTURES.FRONTEND_REACT!);
    if (harness.mode === 'mock') {
      harness.setMockUserState({ skillRunsUsed: 5, planName: 'FREE' });
    } else {
      for (let i = 0; i < 5; i += 1) {
        const r = await harness.apiFetch<{ type: string }>('/api/v1/skills/start', {
          method: 'POST',
          body: { skillName: 'tailor-resume', userJobId, forceRefresh: true },
        });
        expect(r.data.type).toBe('RESULT');
      }
    }

    const limitsBefore = await harness.getUsageLimits();
    const tokensBefore = await harness.getUsageTokens();
    expect(limitsBefore.skillRuns.remaining).toBe(0);

    const sixth = await harness.apiFetch<{ code?: string; feature?: string }>(
      '/api/v1/skills/start',
      { method: 'POST', body: { skillName: 'cover-letter', userJobId } },
    );
    expect(sixth.status).toBe(402);
    expect(sixth.data.code).toBe('PLAN_LIMIT_EXCEEDED');

    await assertZeroTokensAndRunsDeducted(harness, limitsBefore, tokensBefore);
  });

  test('T2-F5-03 HTTP 429 per-minute rate limit on /skills/start rejects 6th rapid call with 0 deduction', async () => {
    if (harness.mode === 'mock') harness.rateLimitEnabled = true;
    await harness.upgradeToPro();
    const userJobId = await harness.resolveUserJobId(PERSONA_FIXTURES.FRONTEND_REACT!);

    for (let i = 0; i < 5; i += 1) {
      const okRes = await harness.apiFetch<{ type: string }>('/api/v1/skills/start', {
        method: 'POST',
        body: { skillName: 'tailor-resume', userJobId, forceRefresh: true },
      });
      expect(okRes.status).toBe(200);
    }

    const limitsBefore = await harness.getUsageLimits();
    const tokensBefore = await harness.getUsageTokens();

    const sixth = await harness.apiFetch('/api/v1/skills/start', {
      method: 'POST',
      body: { skillName: 'cover-letter', userJobId },
    });
    expect(sixth.status).toBe(429);
    expect(sixth.headers['retry-after']).toBeDefined();

    await assertZeroTokensAndRunsDeducted(harness, limitsBefore, tokensBefore);
  });

  test('T2-F5-04 Unauthenticated & unconsented access blocked cleanly with 0 tokens', async () => {
    const userJobId = await harness.resolveUserJobId(PERSONA_FIXTURES.FRONTEND_REACT!);

    // (a) Unauthenticated after logout
    await harness.apiFetch('/api/v1/auth/logout', { method: 'POST' });
    const unauthLimits = await harness.apiFetch('/api/v1/usage/limits');
    expect(unauthLimits.status).toBe(401);
    const unauthSkill = await harness.apiFetch('/api/v1/skills/start', {
      method: 'POST',
      body: { skillName: 'tailor-resume', userJobId },
    });
    expect(unauthSkill.status).toBe(401);

    // (b) Authenticated without AI processing consent (mock mode verifies 403 gate directly)
    if (harness.mode === 'mock') {
      await harness.createIsolatedUser({ aiProcessingConsent: false });
      const limitsBefore = await harness.getUsageLimits();
      const tokensBefore = await harness.getUsageTokens();
      const noConsentRes = await harness.apiFetch('/api/v1/skills/start', {
        method: 'POST',
        body: { skillName: 'tailor-resume', userJobId },
      });
      expect(noConsentRes.status).toBe(403);
      await assertZeroTokensAndRunsDeducted(harness, limitsBefore, tokensBefore);
    }
  });

  test('T2-F5-05 Cancelled / inactive subscription gate blocks with 402 & 0 deduction', async () => {
    test.skip(harness.mode === 'fullstack', 'Requires Stripe webhook / DB update to mark org CANCELLED in fullstack');
    const userJobId = await harness.resolveUserJobId(PERSONA_FIXTURES.FRONTEND_REACT!);
    harness.setMockUserState({ subscriptionStatus: 'CANCELLED' });

    const limitsBefore = await harness.getUsageLimits();
    const tokensBefore = await harness.getUsageTokens();

    const res = await harness.apiFetch<{ code?: string; feature?: string }>('/api/v1/skills/start', {
      method: 'POST',
      body: { skillName: 'tailor-resume', userJobId },
    });
    expect(res.status).toBe(402);
    expect(res.data.code).toBe('PLAN_LIMIT_EXCEEDED');
    expect(res.data.feature).toBe('subscription_inactive');

    await assertZeroTokensAndRunsDeducted(harness, limitsBefore, tokensBefore);
  });

  test('T2-F5-06 Invalid skillName (400) & nonexistent userJobId (ERROR) deduct 0 tokens', async () => {
    const limitsBefore = await harness.getUsageLimits();
    const tokensBefore = await harness.getUsageTokens();
    const userJobId = await harness.resolveUserJobId(PERSONA_FIXTURES.FRONTEND_REACT!);

    const invalidSkill = await harness.apiFetch<{ code?: string }>('/api/v1/skills/start', {
      method: 'POST',
      body: { skillName: 'invalid-skill-$$', userJobId },
    });
    expect(invalidSkill.status).toBe(400);

    const missingJob = await harness.apiFetch<{ type: string; tokensUsed?: number }>('/api/v1/skills/start', {
      method: 'POST',
      body: { skillName: 'tailor-resume', userJobId: crypto.randomUUID() },
    });
    expect(missingJob.status).toBe(200);
    expect(missingJob.data.type).toBe('ERROR');
    expect(missingJob.data.tokensUsed ?? 0).toBe(0);

    await assertZeroTokensAndRunsDeducted(harness, limitsBefore, tokensBefore);
  });
});
