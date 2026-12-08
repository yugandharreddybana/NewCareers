/**
 * skillsApi.ts - single source of truth for the AI-skills HTTP layer.
 */
import { AxiosError } from 'axios';
import { api, ensureFreshSession } from './api';
import { getUserFacingErrorMessage, isTechnicalOrProviderDiagnostic } from '@/lib/userFacingError';
import type {
  RunAllSkillsBatchStatus,
  SkillRunResponse,
  SkillStartRequest,
  ConversationReplyRequest,
  RunAllSkillsResponse,
} from '@/types/skills';

const SKILL_TIMEOUT_MS           = 180_000;
/** Tailor CV runs one large NVIDIA pass; allow up to 7 minutes end-to-end. */
const TAILOR_RESUME_TIMEOUT_MS   = 420_000;
const RUN_ALL_TIMEOUT_MS         = 600_000;
const PDF_TIMEOUT_MS      = 60_000;
const PDF_BUNDLE_TIMEOUT  = 120_000;

async function withFreshSessionRetry<T>(request: () => Promise<T>): Promise<T> {
  await ensureFreshSession();
  try {
    return await request();
  } catch (err) {
    const status = (err as { response?: { status?: number } })?.response?.status;
    if (status === 401 || status === 403) {
      await ensureFreshSession();
      return request();
    }
    throw err;
  }
}

export const skillsApi = {
  start: (req: SkillStartRequest): Promise<SkillRunResponse> => {
    const timeout =
      req.skillName === 'tailor-resume' ? TAILOR_RESUME_TIMEOUT_MS : SKILL_TIMEOUT_MS;
    return api
      .post<SkillRunResponse>('/skills/start', req, { timeout, skipGlobalLoader: true })
      .then(r => r.data);
  },

  outreachDraft: (userJobId: string, channel = 'linkedin', tone = 'professional') =>
    api
      .post<import('@/types/skills-data').OutreachData>(
        '/skills/outreach/draft',
        null,
        {
          params: { userJobId, channel, tone },
          timeout: SKILL_TIMEOUT_MS,
          skipGlobalLoader: true,
        },
      )
      .then(r => r.data),

  applyQuestionAnswer: (
    userJobId: string,
    question: string,
    rerun = false,
  ): Promise<{ answer: string }> =>
    api
      .post<{ answer: string }>(
        '/skills/apply/answer',
        { userJobId, question, rerun },
        { timeout: SKILL_TIMEOUT_MS, skipGlobalLoader: true },
      )
      .then(r => r.data),

  reply: (req: ConversationReplyRequest): Promise<SkillRunResponse> =>
    api.post<SkillRunResponse>('/skills/conversation/reply', req, { timeout: SKILL_TIMEOUT_MS }).then(r => r.data),

  runAll: (userJobId: string): Promise<RunAllSkillsResponse> =>
    api.post<RunAllSkillsResponse>(
      `/skills/run-all/${userJobId}`, null, { timeout: RUN_ALL_TIMEOUT_MS },
    ).then(r => r.data),

  runAllAsync: (userJobId: string): Promise<RunAllSkillsBatchStatus> =>
    api.post<RunAllSkillsBatchStatus>(
      `/skills/run-all-async/${userJobId}`,
      null,
      { timeout: 30_000 },
    ).then(r => r.data),

  getRunAllStatus: (batchId: string): Promise<RunAllSkillsBatchStatus> =>
    api.get<RunAllSkillsBatchStatus>(`/skills/run-all/${batchId}/status`).then(r => r.data),

  /** Returns null when there is no saved run (HTTP 204). Never throws for "no previous run". */
  getLastRun: async (userJobId: string, skillName: string): Promise<SkillRunResponse | null> => {
    const r = await api.get<SkillRunResponse>(`/skills/last-run/${userJobId}/${skillName}`, {
      skipGlobalLoader: true,
      validateStatus: (status) => status === 200 || status === 204 || status === 404,
    });
    if (r.status === 204 || r.status === 404) return null;
    return r.data;
  },

  getCompletedSkills: async (userJobId: string): Promise<string[]> => {
    const r = await api.get<string[]>(`/skills/completed/${userJobId}`, {
      skipGlobalLoader: true,
      validateStatus: (status) => status === 200 || status === 404,
    });
    if (r.status === 404) return [];
    return r.data ?? [];
  },

  getRunHistory: async (userJobId: string, skillName: string) => {
    const r = await api.get<
      Array<{
        id: string;
        createdAt: string;
        output: Record<string, unknown>;
        totalTokens?: number | null;
      }>
    >(`/skills/run-history/${userJobId}/${skillName}`, { skipGlobalLoader: true });
    return r.data ?? [];
  },

  downloadSkillPdf: async (
    userJobId: string,
    skillName: string,
    runId?: string,
  ): Promise<void> => {
    try {
      const params = runId ? { runId } : undefined;
      const response = await withFreshSessionRetry(() =>
        api.get(`/skills/pdf/${userJobId}/${skillName}`, {
          params,
          responseType: 'blob',
          timeout: PDF_TIMEOUT_MS,
        }),
      );
      const blob = asPdfBlob(response.data);
      const header = await readBlobPrefix(blob, 5);
      if (!hasPdfMagicBytes(blob.size, header)) {
        throw new Error(await pdfDownloadErrorMessage({ response: { data: response.data } }));
      }
      triggerDownload(
        blob,
        filenameFromDisposition(response.headers?.['content-disposition'], `${skillName}-report.pdf`),
      );
    } catch (err: unknown) {
      if (err instanceof Error && err.message && !('response' in err)) {
        throw err;
      }
      throw new Error(await pdfDownloadErrorMessage(err));
    }
  },

  downloadEvaluationReportPdf: async (
    payload: import('@/lib/downloadJobEvaluationPdf').JobEvaluationPdfPayload,
    filename: string,
  ): Promise<void> => {
    try {
      const { sanitizeJobEvaluationPdfPayload } = await import('@/lib/downloadJobEvaluationPdf');
      const body = sanitizeJobEvaluationPdfPayload(payload);
      // Force deterministic JSON payload to avoid transport-time serialization edge cases.
      const jsonBody = JSON.stringify(body);
      JSON.parse(jsonBody);
      const response = await withFreshSessionRetry(() =>
        api.post('/skills/pdf/evaluation-report', jsonBody, {
          responseType: 'blob',
          timeout: PDF_TIMEOUT_MS,
          headers: { 'Content-Type': 'application/json' },
        }),
      );
      const blob = asPdfBlob(response.data);
      if (blob.size < 5) {
        throw new Error('Empty PDF response');
      }
      triggerDownload(blob, filename.endsWith('.pdf') ? filename : `${filename}.pdf`);
    } catch (err: unknown) {
      const message = await pdfDownloadErrorMessage(err);
      throw new Error(message);
    }
  },

  downloadAllPdf: async (userJobId: string): Promise<void> => {
    const response = await withFreshSessionRetry(() =>
      api.get(
        `/skills/pdf/${userJobId}/all`,
        { responseType: 'blob', timeout: PDF_BUNDLE_TIMEOUT },
      ),
    );
    triggerDownload(asPdfBlob(response.data), 'Landrole-complete-pack.pdf');
  },

  downloadResumePdf: async (userJobId: string): Promise<void> => {
    try {
      const response = await withFreshSessionRetry(() =>
        api.get(
          `/skills/pdf/${userJobId}/resume`,
          { responseType: 'blob', timeout: PDF_TIMEOUT_MS },
        ),
      );
      const blob = asPdfBlob(response.data);
      const header = await readBlobPrefix(blob, 5);
      if (!hasPdfMagicBytes(blob.size, header)) {
        throw new Error(await pdfDownloadErrorMessage({ response: { data: response.data } }));
      }
      triggerDownload(
        blob,
        filenameFromDisposition(response.headers?.['content-disposition'], 'CV.pdf'),
      );
    } catch (err: unknown) {
      if (err instanceof Error && err.message && !('response' in err)) {
        throw err;
      }
      throw new Error(await pdfDownloadErrorMessage(err));
    }
  },

  downloadResumeDocx: async (userJobId: string): Promise<void> => {
    try {
      const response = await withFreshSessionRetry(() =>
        api.get(
          `/skills/docx/${userJobId}/resume`,
          {
            responseType: 'blob',
            timeout: PDF_TIMEOUT_MS,
          },
        ),
      );
      const raw = response.data instanceof Blob
        ? response.data
        : new Blob([response.data as BlobPart]);
      const header = await readBlobPrefix(raw, 2);
      // DOCX is a zip archive.
      if (raw.size < 4 || header[0] !== 0x50 || header[1] !== 0x4b) {
        throw new Error(await pdfDownloadErrorMessage({ response: { data: raw } }));
      }
      const blob = new Blob([raw], {
        type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      });
      triggerDownload(
        blob,
        filenameFromDisposition(response.headers?.['content-disposition'], 'CV.docx'),
      );
    } catch (err: unknown) {
      if (err instanceof Error && err.message && !('response' in err)) {
        throw err;
      }
      throw new Error(await pdfDownloadErrorMessage(err));
    }
  },

  getResumePreview: async (userJobId: string) => {
    const r = await api.get<{
      html: string;
      tailoredMarkdown: string;
      baselineMarkdown: string;
    }>(`/skills/resume/${userJobId}/preview`, {
      skipGlobalLoader: true,
      validateStatus: (status) => status === 200 || status === 204 || status === 404,
    });
    if (r.status === 204 || r.status === 404) return null;
    return r.data;
  },

  evaluate:      (userJobId: string)                       => skillsApi.start({ skillName: 'evaluate', userJobId }),
  tailorResume:  (userJobId: string)                       => skillsApi.start({ skillName: 'tailor-resume', userJobId }),
  research:      (userJobId: string)                       => skillsApi.start({ skillName: 'research', userJobId }),
  outreach:      (
    userJobId: string,
    channel: 'linkedin' | 'email' | 'follow-up' = 'linkedin',
    tone: 'professional' | 'conversational' | 'direct' = 'professional',
  ) =>
    skillsApi.start({ skillName: 'outreach', userJobId, channel, tone }),
  apply:         (userJobId: string, step = 'all')         => skillsApi.start({ skillName: 'apply', userJobId, step }),
  prepInterview: (userJobId: string)                       => skillsApi.start({ skillName: 'prep-interview', userJobId }),
  compare:       (userJobIds: string[])                    => skillsApi.start({ skillName: 'compare', compareJobIds: userJobIds }),
  triage:        ()                                        => skillsApi.start({ skillName: 'triage' }),
  last:          (userJobId: string, skill: string)        => skillsApi.getLastRun(userJobId, skill),
};

function hasPdfMagicBytes(size: number, prefix: Uint8Array): boolean {
  return (
    size >= 5 &&
    prefix.length >= 4 &&
    prefix[0] === 0x25 &&
    prefix[1] === 0x50 &&
    prefix[2] === 0x44 &&
    prefix[3] === 0x46
  );
}

async function readBlobPrefix(blob: Blob, length: number): Promise<Uint8Array> {
  const slice = blob.slice(0, length);
  if (typeof slice.arrayBuffer === 'function') {
    return new Uint8Array(await slice.arrayBuffer());
  }
  if (typeof FileReader !== 'undefined') {
    return await new Promise<Uint8Array>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer));
      reader.onerror = () => reject(reader.error ?? new Error('Could not read file'));
      reader.readAsArrayBuffer(slice);
    });
  }
  return new Uint8Array(await new Response(slice).arrayBuffer());
}

async function readBlobText(blob: Blob): Promise<string> {
  if (typeof blob.text === 'function') {
    return blob.text();
  }
  if (typeof FileReader !== 'undefined') {
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
      reader.onerror = () => reject(reader.error ?? new Error('Could not read text'));
      reader.readAsText(blob);
    });
  }
  return new Response(blob).text();
}

function asPdfBlob(data: unknown): Blob {
  if (data instanceof Blob) {
    return data.type === 'application/pdf' ? data : new Blob([data], { type: 'application/pdf' });
  }
  return new Blob([data as BlobPart], { type: 'application/pdf' });
}

async function pdfDownloadErrorMessage(err: unknown): Promise<string> {
  const ax = err as { response?: { status?: number; data?: unknown } };
  const status = ax.response?.status;
  const data = ax.response?.data;
  if (data instanceof Blob) {
    try {
      const text = await readBlobText(data);
      const json = JSON.parse(text) as Record<string, unknown>;
      const raw =
        typeof json.error === 'string'
          ? json.error
          : typeof json.message === 'string'
            ? json.message
            : '';
      if (status === 402 || json.error === 'PLAN_LIMIT_EXCEEDED') {
        const synth = new AxiosError('Request failed', undefined, undefined, undefined, {
          status: status ?? 402,
          data: json,
          statusText: '',
          headers: {},
          config: {} as never,
        });
        return getUserFacingErrorMessage(
          synth,
          'You have reached your plan limit for this feature. Upgrade your plan to continue.',
        );
      }
      if (raw.trim() && !isTechnicalOrProviderDiagnostic(raw)) {
        const synth = new AxiosError('Request failed', undefined, undefined, undefined, {
          status: status ?? 400,
          data: json,
          statusText: '',
          headers: {},
          config: {} as never,
        });
        const safe = getUserFacingErrorMessage(synth, '');
        if (safe && (status == null || status < 500 || !safe.startsWith('Server error ('))) {
          return safe;
        }
      }
    } catch {
      /* not JSON */
    }
  }
  if (status === 400) {
    return 'Could not process that PDF request. Refresh the page and try again.';
  }
  if (status === 401) {
    return 'Your session may have expired. Please sign in again to download this file.';
  }
  if (status === 402) {
    return 'You have reached your plan limit for this feature. Upgrade your plan to continue.';
  }
  if (status === 403) {
    return 'You do not have permission to download this file. Please sign in again if this persists.';
  }
  if (status === 404) {
    return 'This download is not available right now. Generate the skill output first and try again.';
  }
  if (status === 500) {
    return 'Could not generate the file right now. Please try again shortly.';
  }
  if (status === 502 || status === 503) {
    return 'Service temporarily unavailable. Please try again shortly.';
  }
  return 'Could not generate the PDF. Please try again.';
}

function filenameFromDisposition(header: unknown, fallback: string): string {
  if (typeof header !== 'string' || header.trim() === '') return fallback;
  const quoted = /filename="([^"]+)"/i.exec(header);
  const name = quoted?.[1]?.trim();
  return name && name.length > 0 ? name : fallback;
}

function triggerDownload(blob: Blob, filename: string): void {
  const url  = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href     = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.URL.revokeObjectURL(url);
}
