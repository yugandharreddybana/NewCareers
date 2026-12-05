import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from './api';
import { skillsApi } from './skillsApi';
import { tokenStore } from '@/lib/tokenStore';
import { server } from '@/test/server';

const futureExpPayload = btoa(JSON.stringify({ sub: 'user-1', exp: 4102444800 }));
const TEST_JWT = `eyJhbGciOiJIUzI1NiJ9.${futureExpPayload}.sig`;

describe('skillsApi', () => {
  beforeEach(() => {
    tokenStore.setAccessOnly(TEST_JWT);
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  });

  afterEach(() => {
    tokenStore.clear();
    vi.restoreAllMocks();
  });

  it('uses 420_000ms timeout for tailor-resume and 180_000ms for cover-letter', async () => {
    const postSpy = vi.spyOn(api, 'post').mockResolvedValue({
      data: { type: 'RESULT', skillName: 'tailor-resume', data: {} },
    });

    await skillsApi.start({ skillName: 'tailor-resume', userJobId: 'job-1' });
    expect(postSpy).toHaveBeenLastCalledWith(
      '/skills/start',
      { skillName: 'tailor-resume', userJobId: 'job-1' },
      { timeout: 420_000, skipGlobalLoader: true },
    );

    await skillsApi.start({ skillName: 'cover-letter', userJobId: 'job-1' });
    expect(postSpy).toHaveBeenLastCalledWith(
      '/skills/start',
      { skillName: 'cover-letter', userJobId: 'job-1' },
      { timeout: 180_000, skipGlobalLoader: true },
    );
  });

  it('validates %PDF magic bytes in downloadResumePdf and downloadSkillPdf', async () => {
    const createUrlSpy = vi.spyOn(window.URL, 'createObjectURL');
    await skillsApi.downloadResumePdf('job-1');
    expect(createUrlSpy).toHaveBeenCalledTimes(1);

    await skillsApi.downloadSkillPdf('job-1', 'cover-letter');
    expect(createUrlSpy).toHaveBeenCalledTimes(2);
  });

  it('rejects non-PDF JSON blobs in downloadResumePdf and downloadSkillPdf with user-safe error', async () => {
    server.use(
      http.get('*/api/v1/skills/pdf/:userJobId/resume', () =>
        HttpResponse.json({ error: 'No tailored resume found for this job.' }, { status: 404 }),
      ),
      http.get('*/api/v1/skills/pdf/:userJobId/:skillName', () =>
        HttpResponse.json({ error: 'No cover letter found for this job.' }, { status: 404 }),
      ),
    );

    await expect(skillsApi.downloadResumePdf('job-1')).rejects.toThrow(
      /No tailored resume found/i,
    );
    await expect(skillsApi.downloadSkillPdf('job-1', 'cover-letter')).rejects.toThrow(
      /No cover letter found/i,
    );
  });
});
