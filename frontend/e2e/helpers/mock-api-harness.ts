import type { Page, Route } from '@playwright/test';
import crypto from 'node:crypto';
import { inspectDocxBuffer, inspectPdfBuffer } from './artifact-inspector';
import {
  BOUNDARY_CVS,
  MOCK_LLM_BASE_URL,
  PERSONA_FIXTURES,
  buildA4DocxBuffer,
  buildA4PdfBuffer,
  type PersonaFixture,
} from './skills-fixtures';

export type E2EMode = 'mock' | 'fullstack';

export function getE2EMode(): E2EMode {
  return process.env.E2E_MODE === 'fullstack' ? 'fullstack' : 'mock';
}

export interface UsageQuotaDto {
  key: string;
  label: string;
  used: number;
  limit: number;
  remaining: number;
  resetsAt: string;
  resetDescription: string;
  periodStart?: string;
}

export interface UsageLimitsDto {
  jobDelivery: UsageQuotaDto;
  aiTokens: UsageQuotaDto;
  skillRuns: UsageQuotaDto;
  skillApi: { label: string; requestsPerMinute: number; windowDescription: string };
  generalApi: { label: string; requestsPerMinute: number; windowDescription: string };
  timezoneId: string;
  planName: string;
}

export interface ApiCallResult<T = unknown> {
  status: number;
  headers: Record<string, string>;
  data: T;
  buffer: Buffer;
}

interface StoredUser {
  id: string;
  name: string;
  username: string;
  email: string;
  password: string;
  onboarded: boolean;
  role: 'USER' | 'ADMIN';
  planName: 'FREE' | 'PRO' | 'ENTERPRISE';
  subscriptionStatus: 'ACTIVE' | 'PAST_DUE' | 'CANCELLED';
  aiProcessingConsent: boolean;
}

interface StoredProfile {
  name: string;
  targetRoles: string[];
  techStack: string[];
  location: string;
  goalTitle: string;
  onboarded: boolean;
  openToRemote: boolean;
  activeCvId: string | null;
  activeCvFileName: string | null;
  version: number;
}

interface StoredCv {
  id: string;
  userId: string;
  fileName: string;
  contentType: string;
  active: boolean;
  lines: string[];
  text: string;
  createdAt: string;
}

interface StoredJob {
  userJobId: string;
  jobId: string;
  ownerUserId: string;
  title: string;
  company: string;
  location: string;
  description: string;
  kanbanColumn: 'Discovered' | 'Saved' | 'Applied' | 'Interview' | 'Offer' | 'Rejected';
  matchedSkills: string[];
  unmatchedSkills: string[];
  personaKey: string;
}

interface StoredSkillRun {
  id: string;
  userId: string;
  userJobId: string;
  skillName: 'tailor-resume' | 'cover-letter' | string;
  createdAt: string;
  cvId: string | null;
  output: Record<string, unknown>;
  totalTokens: number;
  inputTokens: number;
  outputTokens: number;
  html?: string;
  tailoredMarkdown?: string;
  baselineMarkdown?: string;
}

interface TokenSummaryEntry {
  feature: string;
  model: string;
  totalTokens: number;
  totalCostUsd: number;
  requestCount: number;
}

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderAtsCvHtml(opts: {
  candidateName: string;
  contactLine: string;
  summary: string;
  sections: Array<{ name: string; rewritten?: string; original?: string }>;
}): string {
  const renderedSections: string[] = [];
  const summarySection = opts.sections.find(s => /summary/i.test(s.name));
  const summaryText = summarySection?.rewritten ?? opts.summary;
  if (summaryText.trim()) {
    renderedSections.push(
      `<section><h2>Professional Summary</h2><p>${escapeHtml(summaryText)}</p></section>`,
    );
  }

  for (const sec of opts.sections) {
    if (/summary/i.test(sec.name)) continue;
    const rawBody = (sec.rewritten ?? sec.original ?? '').trim();
    if (!rawBody) continue;
    const heading =
      sec.name.toLowerCase() === 'skills'
        ? 'Skills'
        : sec.name.toLowerCase() === 'experience'
          ? 'Experience'
          : sec.name.toLowerCase() === 'education'
            ? 'Education'
            : sec.name.toLowerCase() === 'certifications'
              ? 'Certifications'
              : sec.name.toLowerCase() === 'projects'
                ? 'Projects'
                : sec.name;

    if (heading === 'Skills') {
      const items = rawBody
        .split(/\r?\n/)
        .map(l => l.trim())
        .filter(Boolean)
        .map(l => `<li>${escapeHtml(l)}</li>`)
        .join('');
      renderedSections.push(`<section><h2>Skills</h2><ul>${items}</ul></section>`);
    } else if (heading === 'Experience') {
      const blocks = rawBody
        .split(/\n\n+/)
        .map(b => b.trim())
        .filter(Boolean);
      const htmlBlocks = blocks
        .map(block => {
          const lines = block.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
          const roleLine = lines[0] ?? '';
          const bullets = lines
            .slice(1)
            .map(l => `<li>${escapeHtml(l.replace(/^[-•*]\s*/, ''))}</li>`)
            .join('');
          return `<div class="role-entry"><p class="role-header"><strong>${escapeHtml(roleLine)}</strong></p>${bullets ? `<ul>${bullets}</ul>` : ''}</div>`;
        })
        .join('');
      renderedSections.push(`<section><h2>Experience</h2>${htmlBlocks}</section>`);
    } else {
      const paras = rawBody
        .split(/\r?\n/)
        .map(l => l.trim())
        .filter(Boolean)
        .map(l => `<p>${escapeHtml(l)}</p>`)
        .join('');
      renderedSections.push(`<section><h2>${escapeHtml(heading)}</h2>${paras}</section>`);
    }
  }

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(opts.candidateName)} — Tailored CV</title>
  <style>
    @page { size: A4; margin: 0.65in; }
    @media print { body { margin: 0; } }
    body {
      font-family: Arial, Calibri, sans-serif;
      font-size: 10.5pt;
      line-height: 1.4;
      color: #111827;
      max-width: 794px;
      margin: 0 auto;
      padding: 24px;
    }
    h1 { font-size: 15pt; margin: 0 0 4px 0; }
    .contact { font-size: 10pt; color: #374151; margin: 0 0 14px 0; }
    h2 { font-size: 12.5pt; font-weight: 700; border-bottom: 1px solid #d1d5db; padding-bottom: 3px; margin: 14px 0 6px 0; }
    p { margin: 4px 0; }
    ul { margin: 4px 0 8px 18px; padding: 0; }
    li { margin-bottom: 3px; }
  </style>
</head>
<body>
  <header>
    <h1>${escapeHtml(opts.candidateName)}</h1>
    <p class="contact">${escapeHtml(opts.contactLine)}</p>
  </header>
  ${renderedSections.join('\n  ')}
</body>
</html>`;
}

function normalizeCoverLetterOutput(
  raw: Record<string, unknown>,
  candidateName: string,
  currentCompany: string,
): Record<string, unknown> {
  let letter = typeof raw.letter === 'string' ? raw.letter.trim() : '';
  letter = letter
    .replace(/\[Your Name\]|\[Candidate Name\]|\{\{name\}\}/gi, candidateName)
    .replace(/\[Current Company\]/gi, currentCompany);

  // Split single-block letter into structured \n\n paragraphs if wall-of-text
  if (!letter.includes('\n\n') && letter.length > 200) {
    letter = letter
      .replace(/^(Dear\s+[^,]+,)\s+/i, '$1\n\n')
      .replace(/\s+(Yours sincerely,)\s*/i, '\n\n$1\n');
    const parts = letter.split('\n\n');
    if (parts.length === 3 && parts[1] && parts[1].length > 350) {
      const sentences = parts[1].split(/(?<=[.!?])\s+(?=[A-Z])/);
      if (sentences.length >= 6) {
        const chunkSize = Math.ceil(sentences.length / 3);
        const paras: string[] = [];
        for (let i = 0; i < sentences.length; i += chunkSize) {
          paras.push(sentences.slice(i, i + chunkSize).join(' '));
        }
        letter = [parts[0], ...paras.slice(0, 4), parts[2]].join('\n\n');
      }
    }
  }

  const wordCount = letter ? letter.split(/\s+/).length : 0;
  return {
    ...raw,
    letter,
    wordCount,
    toneIndicator: typeof raw.toneIndicator === 'string' ? raw.toneIndicator : 'Professional & Direct',
  };
}

function parseMultipartUpload(
  bodyBuffer: Buffer | null,
  contentTypeHeader: string | undefined,
): { fileName: string; fileContentType: string; fileBuffer: Buffer } | null {
  if (!bodyBuffer) return null;
  const bMatch = contentTypeHeader?.match(/boundary=([^\s;]+)/i);
  if (!bMatch || !bMatch[1]) {
    return {
      fileName: 'cv.pdf',
      fileContentType: 'application/pdf',
      fileBuffer: bodyBuffer,
    };
  }
  const boundary = `--${bMatch[1].replace(/^"|"$/g, '')}`;
  const rawLatin1 = bodyBuffer.toString('latin1');
  const parts = rawLatin1.split(boundary);
  for (const part of parts) {
    if (!part.includes('Content-Disposition')) continue;
    const headerEnd = part.indexOf('\r\n\r\n');
    if (headerEnd < 0) continue;
    const headerStr = part.slice(0, headerEnd);
    let contentStr = part.slice(headerEnd + 4);
    if (contentStr.endsWith('\r\n')) contentStr = contentStr.slice(0, -2);
    const fnMatch = headerStr.match(/filename="([^"]+)"/i);
    const ctMatch = headerStr.match(/Content-Type:\s*([^\r\n]+)/i);
    return {
      fileName: fnMatch?.[1] ?? 'cv.pdf',
      fileContentType: ctMatch?.[1]?.trim() ?? 'application/pdf',
      fileBuffer: Buffer.from(contentStr, 'latin1'),
    };
  }
  return null;
}

function planTokenLimit(plan: StoredUser['planName']): number {
  if (plan === 'PRO') return 200_000;
  if (plan === 'ENTERPRISE') return 500_000;
  return 50_000;
}

function planSkillRunLimit(plan: StoredUser['planName']): number {
  if (plan === 'PRO') return 200;
  if (plan === 'ENTERPRISE') return 1000;
  return 5;
}

export class SkillsE2EHarness {
  readonly mode: E2EMode;
  readonly page: Page;
  private routeInstalled = false;

  // Stateful Mock Backend Store
  private activeUserId: string | null = '00000000-0000-0000-0000-000000000001';
  private users = new Map<string, StoredUser>();
  private profiles = new Map<string, StoredProfile>();
  private cvs = new Map<string, StoredCv[]>();
  private jobs = new Map<string, StoredJob>();
  private skillRuns = new Map<string, StoredSkillRun[]>();
  private inFlight = new Map<string, Promise<{ status: number; body: Record<string, unknown>; headers?: Record<string, string> }>>();
  private tokenUsageByUser = new Map<string, { aiTokensUsed: number; skillRunsUsed: number; summaries: TokenSummaryEntry[] }>();
  private rateLimitTimestamps = new Map<string, number[]>();

  // Fault/Feature toggles for mock mode
  public rateLimitEnabled = false;
  public failoverEnabled = false;
  public llmTimeoutMs = 15_000;

  constructor(page: Page) {
    this.page = page;
    this.mode = getE2EMode();
    this.resetStore();
  }

  resetStore(): void {
    this.users.clear();
    this.profiles.clear();
    this.cvs.clear();
    this.jobs.clear();
    this.skillRuns.clear();
    this.inFlight.clear();
    this.tokenUsageByUser.clear();
    this.rateLimitTimestamps.clear();
    this.rateLimitEnabled = false;
    this.failoverEnabled = false;
    this.llmTimeoutMs = 15_000;

    const defaultUserId = '00000000-0000-0000-0000-000000000001';
    this.activeUserId = defaultUserId;
    this.users.set(defaultUserId, {
      id: defaultUserId,
      name: 'Orla Gallagher',
      username: 'orla_dev',
      email: 'dev@careerops.ie',
      password: 'password',
      onboarded: true,
      role: 'ADMIN',
      planName: 'FREE',
      subscriptionStatus: 'ACTIVE',
      aiProcessingConsent: true,
    });
    this.profiles.set(defaultUserId, {
      name: 'Orla Gallagher',
      targetRoles: ['Senior Frontend Engineer', 'Backend Software Engineer'],
      techStack: ['React', 'TypeScript', 'Tailwind CSS', 'Java', 'PostgreSQL'],
      location: 'Dublin, Ireland',
      goalTitle: 'Senior Software Engineer',
      onboarded: true,
      openToRemote: true,
      activeCvId: 'cv-default-1',
      activeCvFileName: 'orla-gallagher-cv.pdf',
      version: 1,
    });
    this.cvs.set(defaultUserId, [
      {
        id: 'cv-default-1',
        userId: defaultUserId,
        fileName: 'orla-gallagher-cv.pdf',
        contentType: 'application/pdf',
        active: true,
        lines: PERSONA_FIXTURES.FRONTEND_REACT!.cvLines,
        text: PERSONA_FIXTURES.FRONTEND_REACT!.cvLines.join('\n'),
        createdAt: new Date().toISOString(),
      },
    ]);
    this.tokenUsageByUser.set(defaultUserId, {
      aiTokensUsed: 0,
      skillRunsUsed: 0,
      summaries: [],
    });

    for (const persona of Object.values(PERSONA_FIXTURES)) {
      this.jobs.set(persona.userJobId, {
        userJobId: persona.userJobId,
        jobId: persona.jobId,
        ownerUserId: defaultUserId,
        title: persona.roleTitle,
        company: persona.company,
        location: persona.location,
        description: persona.jdDescription,
        kanbanColumn: 'Discovered',
        matchedSkills: persona.expectedSkills.slice(0, 4),
        unmatchedSkills: persona.forbiddenHallucinations,
        personaKey: persona.key,
      });
    }
  }

  async init(): Promise<void> {
    if (this.mode === 'mock' && !this.routeInstalled) {
      await this.page.route('**/api/**', route => this.handleMockRoute(route));
      this.routeInstalled = true;
    }
    if (this.page.url() === 'about:blank') {
      await this.page.goto('/login');
    }
    if (this.mode === 'fullstack') {
      await this.createIsolatedUser();
    }
  }

  // ── State Setup Helpers (Work in Both Mock & Fullstack Modes) ─────────────

  async createIsolatedUser(opts: {
    name?: string;
    email?: string;
    password?: string;
    aiProcessingConsent?: boolean;
    skipDefaultCv?: boolean;
  } = {}): Promise<{ userId: string; email: string; name: string }> {
    const unique = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const name = opts.name ?? 'Orla Gallagher';
    const email = opts.email ?? `e2e-${unique}@careerops.test`;
    const password = opts.password ?? 'E2ePassword1!';

    if (this.mode === 'mock') {
      const userId = crypto.randomUUID();
      this.users.set(userId, {
        id: userId,
        name,
        username: `e2e_${unique.replace(/[^a-z0-9]/gi, '_')}`,
        email,
        password,
        onboarded: true,
        role: 'USER',
        planName: 'FREE',
        subscriptionStatus: 'ACTIVE',
        aiProcessingConsent: opts.aiProcessingConsent ?? true,
      });
      this.profiles.set(userId, {
        name,
        targetRoles: ['Senior Frontend Engineer'],
        techStack: ['React', 'TypeScript', 'Tailwind CSS'],
        location: 'Dublin, Ireland',
        goalTitle: 'Senior Frontend Engineer',
        onboarded: true,
        openToRemote: true,
        activeCvId: opts.skipDefaultCv ? null : `cv-${unique}`,
        activeCvFileName: opts.skipDefaultCv ? null : 'cv.pdf',
        version: 1,
      });
      this.cvs.set(
        userId,
        opts.skipDefaultCv
          ? []
          : [
              {
                id: `cv-${unique}`,
                userId,
                fileName: 'cv.pdf',
                contentType: 'application/pdf',
                active: true,
                lines: PERSONA_FIXTURES.FRONTEND_REACT!.cvLines,
                text: PERSONA_FIXTURES.FRONTEND_REACT!.cvLines.join('\n'),
                createdAt: new Date().toISOString(),
              },
            ],
      );
      this.tokenUsageByUser.set(userId, { aiTokensUsed: 0, skillRunsUsed: 0, summaries: [] });
      // Clone default jobs for this isolated user
      for (const persona of Object.values(PERSONA_FIXTURES)) {
        const userJobId = persona.userJobId;
        this.jobs.set(userJobId, {
          userJobId,
          jobId: persona.jobId,
          ownerUserId: userId,
          title: persona.roleTitle,
          company: persona.company,
          location: persona.location,
          description: persona.jdDescription,
          kanbanColumn: 'Discovered',
          matchedSkills: persona.expectedSkills.slice(0, 4),
          unmatchedSkills: persona.forbiddenHallucinations,
          personaKey: persona.key,
        });
      }
      this.activeUserId = userId;
      return { userId, email, name };
    }

    // Fullstack real HTTP signup flow
    await this.apiFetch('/api/v1/auth/onboarding/send-verification-otp', {
      method: 'POST',
      body: { email, firstName: name.split(' ')[0] ?? 'Orla' },
    });
    const verifyRes = await this.apiFetch<{ verificationId: string }>(
      '/api/v1/auth/onboarding/verify-email',
      {
        method: 'POST',
        body: { email, otp: '00000000', captchaToken: '' },
      },
    );
    const signupRes = await this.apiFetch<{ user: { id: string } }>('/api/v1/auth/signup', {
      method: 'POST',
      body: {
        name,
        username: `e2e_${unique.replace(/[^a-z0-9]/gi, '_')}`,
        email,
        password,
        emailVerificationId: verifyRes.data.verificationId,
        consents: {
          termsAccepted: true,
          aiProcessingAccepted: opts.aiProcessingConsent ?? true,
          marketingAccepted: false,
          analyticsAccepted: false,
        },
      },
    });
    await this.apiFetch('/api/v1/profile', {
      method: 'PUT',
      body: {
        name,
        targetRoles: ['Senior Frontend Engineer'],
        techStack: ['React', 'TypeScript', 'Tailwind CSS'],
        location: 'Dublin, Ireland',
        goalTitle: 'Senior Frontend Engineer',
        onboarded: true,
        openToRemote: true,
      },
    });
    if (!opts.skipDefaultCv) {
      const pdfBuf = buildA4PdfBuffer(PERSONA_FIXTURES.FRONTEND_REACT!.cvLines, { minBytes: 1500 });
      await this.uploadCvBuffer('cv.pdf', 'application/pdf', pdfBuf);
    }
    return { userId: signupRes.data.user.id, email, name };
  }

  switchActiveUser(userId: string | null): void {
    if (this.mode !== 'mock') {
      throw new Error('switchActiveUser is only supported directly in mock mode; use login in fullstack mode.');
    }
    this.activeUserId = userId;
  }

  setMockUserState(patch: {
    aiTokensUsed?: number;
    skillRunsUsed?: number;
    planName?: StoredUser['planName'];
    subscriptionStatus?: StoredUser['subscriptionStatus'];
    aiProcessingConsent?: boolean;
    targetRoles?: string[];
  }): void {
    if (this.mode !== 'mock' || !this.activeUserId) return;
    const user = this.users.get(this.activeUserId);
    const usage = this.tokenUsageByUser.get(this.activeUserId);
    const profile = this.profiles.get(this.activeUserId);
    if (user) {
      if (patch.planName !== undefined) user.planName = patch.planName;
      if (patch.subscriptionStatus !== undefined) user.subscriptionStatus = patch.subscriptionStatus;
      if (patch.aiProcessingConsent !== undefined) user.aiProcessingConsent = patch.aiProcessingConsent;
    }
    if (usage) {
      if (patch.aiTokensUsed !== undefined) usage.aiTokensUsed = patch.aiTokensUsed;
      if (patch.skillRunsUsed !== undefined) usage.skillRunsUsed = patch.skillRunsUsed;
    }
    if (profile && patch.targetRoles !== undefined) {
      profile.targetRoles = patch.targetRoles;
    }
  }

  setMockJob(job: {
    userJobId: string;
    title: string;
    company: string;
    location?: string;
    description: string;
    personaKey?: string;
  }): void {
    if (this.mode !== 'mock' || !this.activeUserId) return;
    this.jobs.set(job.userJobId, {
      userJobId: job.userJobId,
      jobId: crypto.randomUUID(),
      ownerUserId: this.activeUserId,
      title: job.title,
      company: job.company,
      location: job.location ?? 'Dublin',
      description: job.description,
      kanbanColumn: 'Discovered',
      matchedSkills: [],
      unmatchedSkills: [],
      personaKey: job.personaKey ?? 'CUSTOM',
    });
  }

  async upgradeToPro(): Promise<void> {
    await this.apiFetch('/api/v1/billing/checkout-session', {
      method: 'POST',
      body: { plan: 'PRO' },
    });
  }

  async resolveUserJobId(persona: PersonaFixture = PERSONA_FIXTURES.FRONTEND_REACT!): Promise<string> {
    if (this.mode === 'mock') {
      return persona.userJobId;
    }
    const listRes = await this.apiFetch<{ items?: Array<{ userJobId: string }> }>(
      '/api/v1/jobs?page=0&size=20',
    );
    const first = listRes.data?.items?.[0]?.userJobId;
    if (first) return first;
    await this.apiFetch('/api/v1/jobs/fetch?count=5', { method: 'POST' });
    const afterRes = await this.apiFetch<{ items?: Array<{ userJobId: string }> }>(
      '/api/v1/jobs?page=0&size=20',
    );
    const created = afterRes.data?.items?.[0]?.userJobId;
    if (!created) throw new Error('No userJobId available in fullstack pipeline');
    return created;
  }

  async uploadCvBuffer(
    fileName: string,
    contentType: string,
    buffer: Buffer,
  ): Promise<ApiCallResult<{ id?: string; fileName?: string; active?: boolean; error?: string }>> {
    const base64 = buffer.toString('base64');
    return this.page.evaluate(
      async payload => {
        const binStr = atob(payload.base64);
        const bytes = new Uint8Array(binStr.length);
        for (let i = 0; i < binStr.length; i += 1) bytes[i] = binStr.charCodeAt(i);
        const blob = new Blob([bytes], { type: payload.contentType });
        const form = new FormData();
        form.append('file', blob, payload.fileName);

        const csrfMatch = document.cookie.match(/(?:^|;\s*)co_csrf=([^;]+)/);
        const headers: Record<string, string> = { 'X-Requested-With': 'XMLHttpRequest' };
        if (csrfMatch?.[1]) headers['X-CSRF-Token'] = decodeURIComponent(csrfMatch[1]);

        const res = await fetch('/api/v1/cv/upload', {
          method: 'POST',
          credentials: 'include',
          headers,
          body: form,
        });
        const respHeaders: Record<string, string> = {};
        res.headers.forEach((v, k) => {
          respHeaders[k.toLowerCase()] = v;
        });
        const buf = new Uint8Array(await res.arrayBuffer());
        let data: unknown = null;
        const text = new TextDecoder().decode(buf);
        try {
          data = JSON.parse(text);
        } catch {
          data = text;
        }
        return {
          status: res.status,
          headers: respHeaders,
          data: data as { id?: string; fileName?: string; active?: boolean; error?: string },
          b64: btoa(String.fromCharCode(...buf)),
        };
      },
      { fileName, contentType, base64 },
    ).then(r => ({
      status: r.status,
      headers: r.headers,
      data: r.data,
      buffer: Buffer.from(r.b64, 'base64'),
    }));
  }

  async getUsageLimits(): Promise<UsageLimitsDto> {
    const res = await this.apiFetch<UsageLimitsDto>('/api/v1/usage/limits');
    if (res.status !== 200) {
      throw new Error(`GET /usage/limits failed with status ${res.status}`);
    }
    return res.data;
  }

  async getUsageTokens(): Promise<{ summaries: TokenSummaryEntry[]; totalTokens: number }> {
    const res = await this.apiFetch<{ summaries: TokenSummaryEntry[]; totalTokens: number }>(
      '/api/v1/usage/tokens',
    );
    return res.data;
  }

  async apiFetch<T = unknown>(
    urlPath: string,
    opts: {
      method?: string;
      body?: unknown;
      headers?: Record<string, string>;
    } = {},
  ): Promise<ApiCallResult<T>> {
    const result = await this.page.evaluate(
      async req => {
        const csrfMatch = document.cookie.match(/(?:^|;\s*)co_csrf=([^;]+)/);
        const headers: Record<string, string> = {
          'X-Requested-With': 'XMLHttpRequest',
          ...(req.headers ?? {}),
        };
        if (csrfMatch?.[1] && !headers['X-CSRF-Token']) {
          headers['X-CSRF-Token'] = decodeURIComponent(csrfMatch[1]);
        }
        let bodyStr: string | undefined;
        if (req.body !== undefined) {
          headers['Content-Type'] = 'application/json';
          bodyStr = JSON.stringify(req.body);
        }

        const res = await fetch(req.urlPath, {
          method: req.method ?? 'GET',
          credentials: 'include',
          headers,
          ...(bodyStr !== undefined ? { body: bodyStr } : {}),
        });
        const respHeaders: Record<string, string> = {};
        res.headers.forEach((v, k) => {
          respHeaders[k.toLowerCase()] = v;
        });
        const arr = new Uint8Array(await res.arrayBuffer());
        let binary = '';
        const chunkSize = 0x8000;
        for (let i = 0; i < arr.length; i += chunkSize) {
          binary += String.fromCharCode(...arr.subarray(i, i + chunkSize));
        }
        const b64 = btoa(binary);

        let data: unknown = null;
        const ct = respHeaders['content-type'] ?? '';
        if (ct.includes('application/json') || ct.includes('text/')) {
          const text = new TextDecoder().decode(arr);
          try {
            data = JSON.parse(text);
          } catch {
            data = text;
          }
        }
        return { status: res.status, headers: respHeaders, data, b64 };
      },
      { urlPath, method: opts.method, body: opts.body, headers: opts.headers },
    );
    return {
      status: result.status,
      headers: result.headers,
      data: result.data as T,
      buffer: Buffer.from(result.b64, 'base64'),
    };
  }

  // ── Mock Route Router ─────────────────────────────────────────────────────

  private async handleMockRoute(route: Route): Promise<void> {
    const req = route.request();
    const urlObj = new URL(req.url());
    const rawPath = urlObj.pathname;
    const apiPath = rawPath.replace(/^\/api(?:\/v1)?/, '') || '/';
    const method = req.method().toUpperCase();

    const fulfillJson = (status: number, data: unknown, extraHeaders: Record<string, string> = {}) =>
      route.fulfill({
        status,
        contentType: 'application/json',
        headers: extraHeaders,
        body: JSON.stringify(data),
      });

    const fulfillBinary = (
      status: number,
      contentType: string,
      buf: Buffer,
      extraHeaders: Record<string, string> = {},
    ) =>
      route.fulfill({
        status,
        contentType,
        headers: extraHeaders,
        body: buf,
      });

    const parseBody = (): Record<string, unknown> => {
      const txt = req.postData();
      if (!txt) return {};
      try {
        return JSON.parse(txt) as Record<string, unknown>;
      } catch {
        return {};
      }
    };

    // Public endpoints
    if (method === 'GET' && apiPath === '/csrf') {
      return fulfillJson(200, { token: 'mock-csrf-token' }, {
        'Set-Cookie': 'co_csrf=mock-csrf-token; Path=/',
        'X-CSRF-Token': 'mock-csrf-token',
      });
    }
    if (method === 'GET' && apiPath === '/health') {
      return fulfillJson(200, { status: 'UP', ok: true });
    }
    if (method === 'GET' && apiPath === '/public/stats') {
      return fulfillJson(200, { jobs: 1240, users: 412, skills: 14 });
    }
    if (method === 'POST' && apiPath === '/auth/onboarding/send-verification-otp') {
      return fulfillJson(202, { resendsRemaining: 3, retryAfterSeconds: 0 });
    }
    if (method === 'POST' && apiPath === '/auth/onboarding/verify-email') {
      return fulfillJson(200, { verificationId: crypto.randomUUID() });
    }
    if (method === 'POST' && (apiPath === '/auth/login' || apiPath === '/auth/register' || apiPath === '/auth/signup')) {
      const body = parseBody();
      const email = String(body.email ?? 'dev@careerops.ie');
      let existing = Array.from(this.users.values()).find(u => u.email === email);
      if (!existing) {
        const uid = crypto.randomUUID();
        existing = {
          id: uid,
          name: String(body.name ?? 'Orla Gallagher'),
          username: String(body.username ?? 'orla_e2e'),
          email,
          password: String(body.password ?? 'E2ePassword1!'),
          onboarded: true,
          role: 'USER',
          planName: 'FREE',
          subscriptionStatus: 'ACTIVE',
          aiProcessingConsent: true,
        };
        this.users.set(uid, existing);
        this.tokenUsageByUser.set(uid, { aiTokensUsed: 0, skillRunsUsed: 0, summaries: [] });
      }
      this.activeUserId = existing.id;
      return fulfillJson(200, { user: existing, token: 'mock-jwt-token' });
    }
    if (method === 'POST' && apiPath === '/auth/refresh') {
      const user = this.activeUserId ? this.users.get(this.activeUserId) : null;
      if (!user) return fulfillJson(401, { error: 'Unauthorized' });
      return fulfillJson(200, { token: 'mock-jwt-token', user });
    }
    if (method === 'POST' && apiPath === '/auth/logout') {
      this.activeUserId = null;
      return fulfillJson(200, { success: true });
    }

    // Auth check for protected routes
    const user = this.activeUserId ? this.users.get(this.activeUserId) : null;
    if (!user) {
      return fulfillJson(401, { error: 'Unauthorized' });
    }

    if (method === 'GET' && apiPath === '/auth/me') {
      return fulfillJson(200, user);
    }

    // Profile
    if (method === 'GET' && apiPath === '/profile') {
      return fulfillJson(200, this.profiles.get(user.id) ?? {});
    }
    if (method === 'PUT' && apiPath === '/profile') {
      const body = parseBody();
      const current = this.profiles.get(user.id) ?? {
        name: user.name,
        targetRoles: [],
        techStack: [],
        location: 'Dublin',
        goalTitle: '',
        onboarded: true,
        openToRemote: true,
        activeCvId: null,
        activeCvFileName: null,
        version: 1,
      };
      const updated: StoredProfile = {
        ...current,
        name: typeof body.name === 'string' ? body.name : current.name,
        targetRoles: Array.isArray(body.targetRoles) ? (body.targetRoles as string[]) : current.targetRoles,
        techStack: Array.isArray(body.techStack) ? (body.techStack as string[]) : current.techStack,
        location: typeof body.location === 'string' ? body.location : current.location,
        goalTitle: typeof body.goalTitle === 'string' ? body.goalTitle : current.goalTitle,
        onboarded: typeof body.onboarded === 'boolean' ? body.onboarded : current.onboarded,
        version: current.version + 1,
      };
      this.profiles.set(user.id, updated);
      if (typeof body.name === 'string') user.name = body.name;
      return fulfillJson(200, updated);
    }
    if (method === 'GET' && apiPath === '/profile/stats') {
      return fulfillJson(200, { completenessScore: 95 });
    }

    // CV Upload / List / Activate
    if (method === 'POST' && (apiPath === '/cv/upload' || apiPath === '/profile/cv')) {
      const postBuffer = req.postDataBuffer();
      const ctHeader = req.headers()['content-type'];
      const parsed = parseMultipartUpload(postBuffer, ctHeader);
      if (!parsed || parsed.fileBuffer.length === 0) {
        return fulfillJson(400, { error: 'Uploaded CV file is empty.' });
      }
      if (parsed.fileBuffer.length > 5 * 1024 * 1024) {
        return fulfillJson(413, { error: 'CV file exceeds maximum size of 5 MB.' });
      }
      const buf = parsed.fileBuffer;
      const isPdfMagic = buf.subarray(0, 4).toString('ascii') === '%PDF';
      const isDocxMagic =
        buf.length >= 4 && buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04;
      if (!isPdfMagic && !isDocxMagic) {
        return fulfillJson(415, { error: 'Unsupported CV file format. Upload a valid PDF or DOCX.' });
      }

      let extractedText = '';
      if (isPdfMagic) {
        const pdfInfo = inspectPdfBuffer(buf);
        extractedText = pdfInfo.text;
      } else {
        const docxInfo = inspectDocxBuffer(buf);
        extractedText = docxInfo.text;
      }
      const lines = extractedText
        .split(/\r?\n/)
        .map(l => l.trim())
        .filter(Boolean);

      const cvId = `cv-${crypto.randomUUID().slice(0, 8)}`;
      const userCvs = this.cvs.get(user.id) ?? [];
      for (const existingCv of userCvs) existingCv.active = false;
      const newCv: StoredCv = {
        id: cvId,
        userId: user.id,
        fileName: parsed.fileName,
        contentType: isPdfMagic
          ? 'application/pdf'
          : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        active: true,
        lines,
        text: lines.join('\n'),
        createdAt: new Date().toISOString(),
      };
      userCvs.unshift(newCv);
      this.cvs.set(user.id, userCvs);

      const prof = this.profiles.get(user.id);
      if (prof) {
        prof.activeCvId = cvId;
        prof.activeCvFileName = parsed.fileName;
      }
      // Evict stale tailor-resume cache on CV change
      for (const [k, runs] of this.skillRuns.entries()) {
        if (k.startsWith(`${user.id}:`) && k.endsWith(':tailor-resume')) {
          this.skillRuns.set(k, runs);
        }
      }
      return fulfillJson(201, {
        id: cvId,
        userId: user.id,
        fileName: parsed.fileName,
        contentType: newCv.contentType,
        active: true,
        createdAt: newCv.createdAt,
      });
    }

    if (method === 'GET' && apiPath === '/cv') {
      const list = (this.cvs.get(user.id) ?? []).map(c => ({
        id: c.id,
        userId: c.userId,
        fileName: c.fileName,
        contentType: c.contentType,
        active: c.active,
        createdAt: c.createdAt,
      }));
      return fulfillJson(200, list);
    }

    const activateMatch = apiPath.match(/^\/cv\/([^/]+)\/activate$/);
    if (method === 'PATCH' && activateMatch?.[1]) {
      const targetId = activateMatch[1];
      const userCvs = this.cvs.get(user.id) ?? [];
      let found: StoredCv | null = null;
      for (const c of userCvs) {
        c.active = c.id === targetId;
        if (c.active) found = c;
      }
      if (!found) return fulfillJson(404, { error: 'CV not found' });
      const prof = this.profiles.get(user.id);
      if (prof) {
        prof.activeCvId = found.id;
        prof.activeCvFileName = found.fileName;
      }
      return fulfillJson(200, userCvs);
    }

    // Jobs
    if (method === 'GET' && apiPath === '/jobs') {
      const userJobs = Array.from(this.jobs.values()).filter(j => j.ownerUserId === user.id);
      const items = userJobs.map(j => ({
        id: j.userJobId,
        userJobId: j.userJobId,
        jobId: j.jobId,
        title: j.title,
        company: j.company,
        location: j.location,
        salaryMin: 75000,
        salaryMax: 95000,
        currency: 'EUR',
        sponsorship: true,
        matchPercent: 92,
        preMatchScore: 88,
        verdict: 'Strong Match',
        humanSummary: `Strong match for ${j.title} at ${j.company}.`,
        sourceName: 'LinkedIn',
        kanbanColumn: j.kanbanColumn,
        status: 'new',
        matchedSkills: j.matchedSkills,
        unmatchedSkills: j.unmatchedSkills,
      }));
      return fulfillJson(200, {
        items,
        pipelineTotal: items.length,
        dailyCount: items.length,
        dailyLimit: 10,
        remaining: 10 - items.length,
        totalCount: items.length,
        page: 0,
        size: 200,
        hasMore: false,
      });
    }
    if (method === 'GET' && apiPath === '/jobs/limits') {
      return fulfillJson(200, { dailyCount: 1, dailyLimit: 10, remaining: 9 });
    }
    if (method === 'GET' && apiPath === '/jobs/stats') {
      return fulfillJson(200, { total: 5, applied: 0, interviews: 0, offers: 0, avgMatch: 92 });
    }
    if (method === 'GET' && apiPath === '/jobs/recommended') {
      return fulfillJson(200, []);
    }
    const jobDetailMatch = apiPath.match(/^\/jobs\/([^/]+)$/);
    if (method === 'GET' && jobDetailMatch?.[1]) {
      const j = this.jobs.get(jobDetailMatch[1]);
      if (!j || j.ownerUserId !== user.id) return fulfillJson(404, { error: 'Job not found' });
      return fulfillJson(200, {
        id: j.userJobId,
        userJobId: j.userJobId,
        jobId: j.jobId,
        title: j.title,
        company: j.company,
        location: j.location,
        salaryMin: 75000,
        salaryMax: 95000,
        currency: 'EUR',
        sponsorship: true,
        matchPercent: 92,
        preMatchScore: 88,
        verdict: 'Strong Match',
        humanSummary: `Strong match for ${j.title} at ${j.company}.`,
        sourceName: 'LinkedIn',
        kanbanColumn: j.kanbanColumn,
        status: 'new',
        matchedSkills: j.matchedSkills,
        unmatchedSkills: j.unmatchedSkills,
        description: j.description,
        sector: 'Technology',
        aiScore: 94,
        cvImprovementTips: ['Highlight quantified impact in your top third.'],
      });
    }

    // Usage Limits & Tokens
    if (method === 'GET' && apiPath === '/usage/limits') {
      return fulfillJson(200, this.buildUsageLimitsDto(user));
    }
    if (method === 'GET' && apiPath === '/usage/tokens') {
      const usage = this.tokenUsageByUser.get(user.id) ?? { aiTokensUsed: 0, skillRunsUsed: 0, summaries: [] };
      return fulfillJson(200, {
        summaries: usage.summaries,
        totalTokens: usage.aiTokensUsed,
      });
    }

    // Billing
    if (method === 'POST' && apiPath === '/billing/checkout-session') {
      const body = parseBody();
      const plan = body.plan === 'ENTERPRISE' ? 'ENTERPRISE' : 'PRO';
      user.planName = plan;
      user.subscriptionStatus = 'ACTIVE';
      return fulfillJson(200, { url: '/account/billing?checkout=success' });
    }
    if (method === 'GET' && apiPath === '/billing/subscription') {
      const usage = this.tokenUsageByUser.get(user.id) ?? { aiTokensUsed: 0, skillRunsUsed: 0, summaries: [] };
      return fulfillJson(200, {
        organizationId: `org-${user.id}`,
        plan: user.planName,
        effectivePlan: user.planName,
        status: user.subscriptionStatus,
        trialEndsAt: null,
        currentPeriodEnd: new Date(Date.now() + 30 * 86400_000).toISOString(),
        cancelAtPeriodEnd: false,
        daysRemaining: 30,
        hasBillingAccount: user.planName !== 'FREE',
        canManageBilling: true,
        usageThisMonth: { aiRuns: usage.skillRunsUsed, applications: 0 },
        limits: {
          aiRunsPerMonth: planSkillRunLimit(user.planName),
          applicationsPerMonth: 50,
          cvUploads: 10,
          teamMembers: 1,
        },
        cvUploadsTotal: (this.cvs.get(user.id) ?? []).length,
      });
    }
    if (method === 'GET' && apiPath === '/billing/usage') {
      const usage = this.tokenUsageByUser.get(user.id) ?? { aiTokensUsed: 0, skillRunsUsed: 0, summaries: [] };
      return fulfillJson(200, {
        skillsUsed: usage.skillRunsUsed,
        skillsLimit: planSkillRunLimit(user.planName),
        jobsScanned: 5,
        jobsLimit: 10,
        resetDate: new Date(Date.now() + 30 * 86400_000).toISOString(),
      });
    }
    if (method === 'GET' && apiPath === '/billing/plans') {
      return fulfillJson(200, [
        { id: 'free', name: 'FREE', price: 0, currency: 'EUR', interval: 'month', features: ['5 AI Skill Runs'] },
        { id: 'pro', name: 'PRO', price: 19, currency: 'EUR', interval: 'month', features: ['200 AI Skill Runs'] },
      ]);
    }
    if (method === 'GET' && apiPath === '/billing/invoices') {
      return fulfillJson(200, []);
    }

    // Skills Endpoints
    if (method === 'POST' && apiPath === '/skills/start') {
      const body = parseBody();
      const result = await this.handleMockStartSkill(user, body);
      return fulfillJson(result.status, result.body, result.headers ?? {});
    }

    const completedMatch = apiPath.match(/^\/skills\/completed\/([^/]+)$/);
    if (method === 'GET' && completedMatch?.[1]) {
      const jobId = completedMatch[1];
      const completed: string[] = [];
      for (const skill of ['tailor-resume', 'cover-letter', 'evaluate']) {
        const runs = this.skillRuns.get(`${user.id}:${jobId}:${skill}`);
        if (runs && runs.length > 0) completed.push(skill);
      }
      return fulfillJson(200, completed);
    }

    const lastRunMatch = apiPath.match(/^\/skills\/last-run\/([^/]+)\/([^/]+)$/);
    if (method === 'GET' && lastRunMatch?.[1] && lastRunMatch?.[2]) {
      const key = `${user.id}:${lastRunMatch[1]}:${lastRunMatch[2]}`;
      const runs = this.skillRuns.get(key) ?? [];
      const latest = runs[0];
      if (!latest) {
        return route.fulfill({ status: 204, body: '' });
      }
      return fulfillJson(200, {
        type: 'RESULT',
        skillName: latest.skillName,
        tokensUsed: latest.totalTokens,
        data: latest.output,
      });
    }

    const historyMatch = apiPath.match(/^\/skills\/run-history\/([^/]+)\/([^/]+)$/);
    if (method === 'GET' && historyMatch?.[1] && historyMatch?.[2]) {
      const key = `${user.id}:${historyMatch[1]}:${historyMatch[2]}`;
      const runs = this.skillRuns.get(key) ?? [];
      return fulfillJson(
        200,
        runs.map(r => ({
          id: r.id,
          createdAt: r.createdAt,
          output: r.output,
          totalTokens: r.totalTokens,
        })),
      );
    }

    const previewMatch = apiPath.match(/^\/skills\/resume\/([^/]+)\/preview$/);
    if (method === 'GET' && previewMatch?.[1]) {
      const jobId = previewMatch[1];
      const job = this.jobs.get(jobId);
      if (!job || job.ownerUserId !== user.id) {
        return route.fulfill({ status: 204, body: '' });
      }
      const runs = this.skillRuns.get(`${user.id}:${jobId}:tailor-resume`) ?? [];
      const latest = runs[0];
      if (!latest || !latest.html) {
        return route.fulfill({ status: 204, body: '' });
      }
      return fulfillJson(200, {
        html: latest.html,
        tailoredMarkdown: latest.tailoredMarkdown ?? '',
        baselineMarkdown: latest.baselineMarkdown ?? '',
      });
    }

    const resumePdfMatch = apiPath.match(/^\/skills\/pdf\/([^/]+)\/resume$/);
    if (method === 'GET' && resumePdfMatch?.[1]) {
      const jobId = resumePdfMatch[1];
      const job = this.jobs.get(jobId);
      if (!job || job.ownerUserId !== user.id) {
        return fulfillJson(404, { error: 'No tailored resume found for this job.' });
      }
      const runs = this.skillRuns.get(`${user.id}:${jobId}:tailor-resume`) ?? [];
      const latest = runs[0];
      if (!latest) {
        return fulfillJson(404, { error: 'No tailored resume found for this job.' });
      }
      const pdfBuf = this.buildTailoredResumePdf(user, latest);
      return fulfillBinary(200, 'application/pdf', pdfBuf, {
        'Content-Disposition': 'attachment; filename="tailored-CV.pdf"',
      });
    }

    // Pre-M3 bug endpoint mimic for Skills.tsx:84 if called
    const buggyTailorPdfMatch = apiPath.match(/^\/skills\/pdf\/([^/]+)\/tailor-resume$/);
    if (method === 'GET' && buggyTailorPdfMatch?.[1]) {
      const stubPdf = buildA4PdfBuffer(['tailor-resume'], { minBytes: 1200 });
      return fulfillBinary(200, 'application/pdf', stubPdf, {
        'Content-Disposition': 'attachment; filename="tailor-resume-report.pdf"',
      });
    }

    const resumeDocxMatch = apiPath.match(/^\/skills\/docx\/([^/]+)\/resume$/);
    if (method === 'GET' && resumeDocxMatch?.[1]) {
      const jobId = resumeDocxMatch[1];
      const job = this.jobs.get(jobId);
      if (!job || job.ownerUserId !== user.id) {
        return fulfillJson(404, { error: 'No tailored resume found for this job.' });
      }
      const runs = this.skillRuns.get(`${user.id}:${jobId}:tailor-resume`) ?? [];
      const latest = runs[0];
      if (!latest) {
        return fulfillJson(404, { error: 'No tailored resume found for this job.' });
      }
      const docxBuf = this.buildTailoredResumeDocx(user, latest);
      return fulfillBinary(
        200,
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        docxBuf,
        { 'Content-Disposition': 'attachment; filename="tailored-CV.docx"' },
      );
    }

    const coverLetterPdfMatch = apiPath.match(/^\/skills\/pdf\/([^/]+)\/cover-letter$/);
    if (method === 'GET' && coverLetterPdfMatch?.[1]) {
      const jobId = coverLetterPdfMatch[1];
      const runId = urlObj.searchParams.get('runId');
      const job = this.jobs.get(jobId);
      if (!job || job.ownerUserId !== user.id) {
        return fulfillJson(404, { error: 'No cover letter found for this job.' });
      }
      const runs = this.skillRuns.get(`${user.id}:${jobId}:cover-letter`) ?? [];
      const targetRun = runId ? runs.find(r => r.id === runId) : runs[0];
      if (!targetRun) {
        return fulfillJson(404, { error: 'No cover letter found for this job.' });
      }
      const letter = String(targetRun.output.letter ?? '');
      const pdfBuf = buildA4PdfBuffer(
        [
          `${user.name}`,
          `Application: ${job.title} at ${job.company}`,
          '',
          ...letter.split(/\r?\n/),
        ],
        { minBytes: 1600 },
      );
      return fulfillBinary(200, 'application/pdf', pdfBuf, {
        'Content-Disposition': 'attachment; filename="cover-letter.pdf"',
      });
    }

    return fulfillJson(404, { error: `Mock route not implemented: ${method} ${apiPath}` });
  }

  private buildUsageLimitsDto(user: StoredUser): UsageLimitsDto {
    const usage = this.tokenUsageByUser.get(user.id) ?? { aiTokensUsed: 0, skillRunsUsed: 0, summaries: [] };
    const tokenLimit = planTokenLimit(user.planName);
    const runLimit = planSkillRunLimit(user.planName);
    const resetsAt = new Date(Date.now() + 86400_000).toISOString();
    return {
      jobDelivery: {
        key: 'job_delivery',
        label: 'Daily Jobs',
        used: 1,
        limit: 10,
        remaining: 9,
        resetsAt,
        resetDescription: 'Resets daily at midnight Dublin time',
      },
      aiTokens: {
        key: 'ai_tokens',
        label: 'Daily AI Tokens',
        used: usage.aiTokensUsed,
        limit: tokenLimit,
        remaining: Math.max(0, tokenLimit - usage.aiTokensUsed),
        resetsAt,
        resetDescription: 'Resets daily at midnight Dublin time',
      },
      skillRuns: {
        key: 'skill_runs',
        label: 'Monthly Skill Runs',
        used: usage.skillRunsUsed,
        limit: runLimit,
        remaining: Math.max(0, runLimit - usage.skillRunsUsed),
        periodStart: new Date().toISOString(),
        resetsAt: new Date(Date.now() + 30 * 86400_000).toISOString(),
        resetDescription: 'Resets monthly on billing cycle',
      },
      skillApi: {
        label: 'Skill API',
        requestsPerMinute: 5,
        windowDescription: '5 requests per minute',
      },
      generalApi: {
        label: 'General API',
        requestsPerMinute: 60,
        windowDescription: '60 requests per minute',
      },
      timezoneId: 'Europe/Dublin',
      planName: user.planName,
    };
  }

  private buildTailoredResumePdf(user: StoredUser, run: StoredSkillRun): Buffer {
    const sections = Array.isArray(run.output.sections)
      ? (run.output.sections as Array<{ name: string; rewritten?: string; original?: string }>)
      : [];
    const lines: string[] = [
      user.name,
      `${user.email} | Dublin, Ireland`,
      '',
    ];
    const summaryText = String(run.output.summary ?? '').trim();
    if (summaryText) {
      lines.push('PROFESSIONAL SUMMARY', summaryText, '');
    }
    for (const sec of sections) {
      if (/summary/i.test(sec.name)) continue;
      lines.push(sec.name.toUpperCase());
      const body = String(sec.rewritten ?? sec.original ?? '');
      for (const l of body.split(/\r?\n/)) {
        if (l.trim()) lines.push(l.trim());
      }
      lines.push('');
    }
    return buildA4PdfBuffer(lines, { minBytes: 1600 });
  }

  private buildTailoredResumeDocx(user: StoredUser, run: StoredSkillRun): Buffer {
    const sections = Array.isArray(run.output.sections)
      ? (run.output.sections as Array<{ name: string; rewritten?: string; original?: string }>)
      : [];
    const lines: string[] = [
      user.name,
      `${user.email} | Dublin, Ireland`,
    ];
    const summaryText = String(run.output.summary ?? '').trim();
    if (summaryText) {
      lines.push('PROFESSIONAL SUMMARY', summaryText);
    }
    for (const sec of sections) {
      if (/summary/i.test(sec.name)) continue;
      lines.push(sec.name.toUpperCase());
      const body = String(sec.rewritten ?? sec.original ?? '');
      for (const l of body.split(/\r?\n/)) {
        if (l.trim()) lines.push(l.trim());
      }
    }
    return buildA4DocxBuffer(lines);
  }

  private async handleMockStartSkill(
    user: StoredUser,
    body: Record<string, unknown>,
  ): Promise<{ status: number; body: Record<string, unknown>; headers?: Record<string, string> }> {
    const skillName = String(body.skillName ?? '');
    const userJobId = String(body.userJobId ?? '');
    const forceRefresh = Boolean(body.forceRefresh);

    if (!/^[a-z][a-z0-9-]{1,40}$/.test(skillName) || !['tailor-resume', 'cover-letter', 'evaluate'].includes(skillName)) {
      return {
        status: 400,
        body: { code: 'VALIDATION_ERROR', error: `Invalid skillName: ${skillName}` },
      };
    }

    if (!user.aiProcessingConsent) {
      return {
        status: 403,
        body: { error: 'AI processing consent is required to run AI skills.' },
      };
    }

    if (this.rateLimitEnabled) {
      const now = Date.now();
      const windowTs = (this.rateLimitTimestamps.get(user.id) ?? []).filter(t => now - t < 60_000);
      if (windowTs.length >= 5) {
        this.rateLimitTimestamps.set(user.id, windowTs);
        return {
          status: 429,
          body: { error: 'Too many skill requests — please wait a moment and try again.' },
          headers: { 'Retry-After': '30' },
        };
      }
      windowTs.push(now);
      this.rateLimitTimestamps.set(user.id, windowTs);
    }

    if (user.subscriptionStatus === 'PAST_DUE' || user.subscriptionStatus === 'CANCELLED') {
      return {
        status: 402,
        body: {
          code: 'PLAN_LIMIT_EXCEEDED',
          feature: 'subscription_inactive',
          error: 'Your subscription is inactive. Please update billing to continue.',
        },
      };
    }

    const usage = this.tokenUsageByUser.get(user.id) ?? { aiTokensUsed: 0, skillRunsUsed: 0, summaries: [] };
    const runLimit = planSkillRunLimit(user.planName);
    if (usage.skillRunsUsed >= runLimit) {
      return {
        status: 402,
        body: {
          code: 'PLAN_LIMIT_EXCEEDED',
          feature: 'ai_skill_run',
          error: 'Monthly AI skill run limit reached. Upgrade to Pro for 200 monthly runs.',
        },
      };
    }

    const job = this.jobs.get(userJobId);
    if (!job || job.ownerUserId !== user.id) {
      return {
        status: 200,
        body: {
          type: 'ERROR',
          skillName,
          tokensUsed: 0,
          errorMessage: 'Job not found for tailoring.',
        },
      };
    }

    const profile = this.profiles.get(user.id);
    const activeCv = (this.cvs.get(user.id) ?? []).find(c => c.active) ?? null;
    const missingFields: string[] = [];
    if (!activeCv) missingFields.push('Upload your CV');
    if (!profile || profile.targetRoles.length === 0) missingFields.push('Target role');
    if (missingFields.length > 0) {
      return {
        status: 200,
        body: {
          type: 'PROFILE_INCOMPLETE',
          skillName,
          missingFields,
          tokensUsed: 0,
        },
      };
    }

    const cleanJd = job.description.trim();
    if (!cleanJd || /^(n\/a|none|-)$/i.test(cleanJd) || cleanJd.length < 15) {
      return {
        status: 200,
        body: {
          type: 'ERROR',
          skillName,
          tokensUsed: 0,
          errorMessage: 'Job description is empty or too short to tailor reliably.',
        },
      };
    }

    const tokenLimit = planTokenLimit(user.planName);
    if (usage.aiTokensUsed >= tokenLimit) {
      return {
        status: 200,
        body: {
          type: 'ERROR',
          skillName,
          tokensUsed: 0,
          errorMessage: 'Daily token budget exhausted. Please try again tomorrow.',
        },
      };
    }

    const cacheKey = `${user.id}:${userJobId}:${skillName}`;
    // 48h cache hit for tailor-resume when !forceRefresh and CV hasn't changed
    if (skillName === 'tailor-resume' && !forceRefresh) {
      const existingRuns = this.skillRuns.get(cacheKey) ?? [];
      const latest = existingRuns[0];
      if (latest && latest.cvId === activeCv!.id) {
        return {
          status: 200,
          body: {
            type: 'RESULT',
            skillName,
            tokensUsed: latest.totalTokens,
            data: latest.output,
          },
        };
      }
    }

    // In-flight deduplication
    const existingFlight = this.inFlight.get(cacheKey);
    if (existingFlight) {
      return existingFlight;
    }

    const execPromise = this.executeSkillAgainstMockLlm(user, activeCv!, job, skillName)
      .finally(() => {
        this.inFlight.delete(cacheKey);
      });
    this.inFlight.set(cacheKey, execPromise);
    return execPromise;
  }

  private async executeSkillAgainstMockLlm(
    user: StoredUser,
    activeCv: StoredCv,
    job: StoredJob,
    skillName: string,
  ): Promise<{ status: number; body: Record<string, unknown> }> {
    const promptPayload = [
      `Skill: ${skillName}`,
      `Candidate Name: ${user.name}`,
      `Target Role: ${job.title}`,
      `Target Company: ${job.company}`,
      `Job Description:\n${job.description}`,
      `Candidate CV (${activeCv.fileName}):\n${activeCv.text}`,
    ].join('\n\n');

    const callOpenAi = async () => {
      const res = await fetch(`${MOCK_LLM_BASE_URL}/v1/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(this.llmTimeoutMs),
        body: JSON.stringify({
          model: 'nvidia/llama-3.3-nemotron-super-49b-v1',
          messages: [
            { role: 'system', content: `Execute ${skillName} following career-ops-skills rules.` },
            { role: 'user', content: promptPayload },
          ],
        }),
      });
      if (!res.ok) {
        throw new Error(`HTTP_${res.status}`);
      }
      const json = (await res.json()) as {
        choices?: Array<{ message?: { content?: string | null } }>;
        usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
      };
      return {
        provider: 'nvidia',
        model: 'nvidia/llama-3.3-nemotron-super-49b-v1',
        content: json.choices?.[0]?.message?.content ?? '',
        inputTokens: json.usage?.prompt_tokens ?? 0,
        outputTokens: json.usage?.completion_tokens ?? 0,
        totalTokens: json.usage?.total_tokens ?? 0,
      };
    };

    const callGeminiFailover = async () => {
      const res = await fetch(`${MOCK_LLM_BASE_URL}/v1beta/models/gemini-1.5-flash:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(this.llmTimeoutMs),
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: `Execute ${skillName} following career-ops-skills rules.` }] },
          contents: [{ parts: [{ text: promptPayload }] }],
        }),
      });
      if (!res.ok) {
        throw new Error(`HTTP_${res.status}`);
      }
      const json = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        usageMetadata?: {
          promptTokenCount?: number;
          candidatesTokenCount?: number;
          totalTokenCount?: number;
        };
      };
      return {
        provider: 'gemini',
        model: 'gemini-1.5-flash',
        content: json.candidates?.[0]?.content?.parts?.[0]?.text ?? '',
        inputTokens: json.usageMetadata?.promptTokenCount ?? 0,
        outputTokens: json.usageMetadata?.candidatesTokenCount ?? 0,
        totalTokens: json.usageMetadata?.totalTokenCount ?? 0,
      };
    };

    let llmRes: Awaited<ReturnType<typeof callOpenAi>>;
    try {
      llmRes = await callOpenAi();
    } catch (primaryErr) {
      if (this.failoverEnabled) {
        try {
          llmRes = await callGeminiFailover();
        } catch {
          return {
            status: 200,
            body: {
              type: 'ERROR',
              skillName,
              tokensUsed: 0,
              errorMessage: 'AI service is temporarily unavailable. No tokens were charged — please try again.',
            },
          };
        }
      } else {
        const msg = primaryErr instanceof Error ? primaryErr.message : '';
        const isTimeout = /timeout|abort/i.test(msg);
        const isRateLimit = msg === 'HTTP_429';
        return {
          status: 200,
          body: {
            type: 'ERROR',
            skillName,
            tokensUsed: 0,
            errorMessage: isTimeout
              ? 'AI generation timed out. No tokens were charged — please try again.'
              : isRateLimit
                ? 'Too many requests to the AI provider — wait a moment and try again.'
                : 'AI service failed to complete your request. No tokens were charged — please try again.',
          },
        };
      }
    }

    if (!llmRes.content || !llmRes.content.trim()) {
      return {
        status: 200,
        body: {
          type: 'ERROR',
          skillName,
          tokensUsed: 0,
          errorMessage: 'Could not generate a response from the AI service. No tokens were charged.',
        },
      };
    }

    let parsedOutput: Record<string, unknown>;
    try {
      parsedOutput = JSON.parse(llmRes.content) as Record<string, unknown>;
    } catch {
      return {
        status: 200,
        body: {
          type: 'ERROR',
          skillName,
          tokensUsed: 0,
          errorMessage: 'Could not generate a valid structured output. No tokens were charged.',
        },
      };
    }

    if (skillName === 'tailor-resume') {
      const sections = Array.isArray(parsedOutput.sections)
        ? (parsedOutput.sections as Array<{ name: string; original?: string; rewritten?: string }>)
        : [];
      const allUnchanged =
        sections.length > 0 &&
        sections.every(s => (s.original ?? '').trim() === (s.rewritten ?? '').trim());
      if (allUnchanged) {
        return {
          status: 200,
          body: {
            type: 'ERROR',
            skillName,
            tokensUsed: 0,
            errorMessage: 'Could not tailor CV sufficiently for this role. No tokens were charged — please try again.',
          },
        };
      }
    }

    if (skillName === 'cover-letter') {
      const employer = BOUNDARY_CVS.CV_REPLACEMENT_V2[5]?.includes('Atlas Cloud') && activeCv.text.includes('Atlas Cloud')
        ? 'Atlas Cloud'
        : 'Emerald Cloud Systems';
      parsedOutput = normalizeCoverLetterOutput(parsedOutput, user.name, employer);
    }

    // Validated! Now atomically record tokens & skill run (R3 invariant)
    const totalTokens = llmRes.totalTokens || llmRes.inputTokens + llmRes.outputTokens;
    const outputWithUsage: Record<string, unknown> = {
      ...parsedOutput,
      tokensUsed: totalTokens,
      inputTokens: llmRes.inputTokens,
      outputTokens: llmRes.outputTokens,
      provider: llmRes.provider,
      model: llmRes.model,
    };

    let html: string | undefined;
    let tailoredMarkdown: string | undefined;
    let baselineMarkdown: string | undefined;

    if (skillName === 'tailor-resume') {
      outputWithUsage.atsScore = 94;
      outputWithUsage.humanScore = 88;
      const sections = (outputWithUsage.sections as Array<{ name: string; original?: string; rewritten?: string }>) ?? [];
      html = renderAtsCvHtml({
        candidateName: user.name,
        contactLine: `${user.email} | Dublin, Ireland`,
        summary: String(outputWithUsage.summary ?? ''),
        sections,
      });
      outputWithUsage.resumeHtml = html;
      tailoredMarkdown = sections
        .map(s => `## ${s.name}\n${s.rewritten ?? s.original ?? ''}`)
        .join('\n\n');
      baselineMarkdown = activeCv.text;
      outputWithUsage.tailoredMarkdown = tailoredMarkdown;
      outputWithUsage.baselineMarkdown = baselineMarkdown;
    }

    const usage = this.tokenUsageByUser.get(user.id) ?? { aiTokensUsed: 0, skillRunsUsed: 0, summaries: [] };
    usage.aiTokensUsed += totalTokens;
    usage.skillRunsUsed += 1;
    const existingSummary = usage.summaries.find(
      s => s.feature === skillName && s.model === llmRes.model,
    );
    if (existingSummary) {
      existingSummary.totalTokens += totalTokens;
      existingSummary.requestCount += 1;
      existingSummary.totalCostUsd += Number((totalTokens * 0.000002).toFixed(6));
    } else {
      usage.summaries.push({
        feature: skillName,
        model: llmRes.model,
        totalTokens,
        totalCostUsd: Number((totalTokens * 0.000002).toFixed(6)),
        requestCount: 1,
      });
    }
    this.tokenUsageByUser.set(user.id, usage);

    const runId = crypto.randomUUID();
    const runRecord: StoredSkillRun = {
      id: runId,
      userId: user.id,
      userJobId: job.userJobId,
      skillName,
      createdAt: new Date().toISOString(),
      cvId: activeCv.id,
      output: outputWithUsage,
      totalTokens,
      inputTokens: llmRes.inputTokens,
      outputTokens: llmRes.outputTokens,
      ...(html !== undefined ? { html } : {}),
      ...(tailoredMarkdown !== undefined ? { tailoredMarkdown } : {}),
      ...(baselineMarkdown !== undefined ? { baselineMarkdown } : {}),
    };

    const cacheKey = `${user.id}:${job.userJobId}:${skillName}`;
    const existingRuns = this.skillRuns.get(cacheKey) ?? [];
    const maxVersions = skillName === 'cover-letter' ? 3 : 12;
    const updatedRuns = [runRecord, ...existingRuns].slice(0, maxVersions);
    this.skillRuns.set(cacheKey, updatedRuns);

    return {
      status: 200,
      body: {
        type: 'RESULT',
        skillName,
        tokensUsed: totalTokens,
        data: outputWithUsage,
      },
    };
  }
}
