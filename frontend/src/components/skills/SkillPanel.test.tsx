import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import SkillPanel from './SkillPanel';
import { skillsApi } from '../../services/skillsApi';

vi.mock('../../services/skillsApi', () => ({
  skillsApi: {
    downloadSkillPdf: vi.fn(() => Promise.resolve()),
    downloadResumePdf: vi.fn(() => Promise.resolve()),
    downloadResumeDocx: vi.fn(() => Promise.resolve()),
    getResumePreview: vi.fn(() => Promise.resolve(null)),
  },
}));

const toastPromise = vi.fn((promise: Promise<unknown>, options?: unknown) => ({ promise, options }));
const toastError = vi.fn();

vi.mock('react-hot-toast', () => ({
  default: {
    promise: (promise: Promise<unknown>, options?: unknown) => toastPromise(promise, options),
    error: (...args: unknown[]) => toastError(...args),
  },
}));

describe('SkillPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders a dedicated panel when the rich payload matches the expected shape', () => {
    render(
      <SkillPanel
        skillName="cover-letter"
        label="Cover Letter"
        userJobId="job-abc"
        state="done"
        data={{
          letter: 'Dear Hiring Manager,',
          wordCount: 123,
          toneIndicator: 'Direct',
          personalisationHighlights: ['Mentions company mission'],
        }}
      />
    );

    expect(screen.getByText('Dear Hiring Manager,')).toBeInTheDocument();
    expect(screen.getByText(/123 words/i)).toBeInTheDocument();
  });

  it('starts the PDF download through skillsApi with user feedback', async () => {
    render(
      <SkillPanel
        skillName="evaluate"
        label="Full Evaluation"
        userJobId="job-abc"
        state="done"
        data={{ text: 'Result text' }}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /pdf/i }));

    await waitFor(() => {
      expect(skillsApi.downloadSkillPdf).toHaveBeenCalledWith('job-abc', 'evaluate', undefined);
    });
    expect(toastPromise).toHaveBeenCalledTimes(1);
  });

  it('falls back to structured output when a rich panel payload is malformed', () => {
    render(
      <SkillPanel
        skillName="cover-letter"
        label="Cover Letter"
        userJobId="job-abc"
        state="done"
        data={{ unexpected: 'shape drift' }}
      />
    );

    expect(screen.getByText(/couldn't render the enhanced cover letter view/i)).toBeInTheDocument();
    expect(screen.getByText('unexpected')).toBeInTheDocument();
    expect(screen.getByText('shape drift')).toBeInTheDocument();
  });

  it('forwards tokensUsed to TailorCvPanel and routes tailor-resume PDF to downloadResumePdf', async () => {
    render(
      <SkillPanel
        skillName="tailor-resume"
        label="Tailor My CV"
        userJobId="job-abc"
        state="done"
        tokensUsed={5200}
        data={{
          summary: 'Tailored CV summary',
          sections: [{ name: 'Summary', rewritten: 'Updated summary' }],
        }}
      />,
    );

    expect(screen.getByText(/5k tokens used to generate this/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /^pdf$/i }));
    await waitFor(() => {
      expect(skillsApi.downloadResumePdf).toHaveBeenCalledWith('job-abc');
    });
    expect(skillsApi.downloadSkillPdf).not.toHaveBeenCalled();
  });

  it('updates displayed tokensUsed when switching across runHistory versions', () => {
    const onHistoryIndexChange = vi.fn();
    const runHistory = [
      {
        id: 'run-2',
        createdAt: '2026-12-05T12:00:00Z',
        totalTokens: 4000,
        output: { summary: 'Latest CV', sections: [] },
      },
      {
        id: 'run-1',
        createdAt: '2026-12-05T10:00:00Z',
        totalTokens: 2000,
        output: { summary: 'Older CV', sections: [] },
      },
    ];

    const { rerender } = render(
      <SkillPanel
        skillName="tailor-resume"
        label="Tailor My CV"
        userJobId="job-abc"
        state="done"
        data={{ summary: 'Latest CV', sections: [] }}
        runHistory={runHistory}
        historyIndex={0}
        onHistoryIndexChange={onHistoryIndexChange}
      />,
    );

    expect(screen.getByText(/4k tokens used to generate this/i)).toBeInTheDocument();

    rerender(
      <SkillPanel
        skillName="tailor-resume"
        label="Tailor My CV"
        userJobId="job-abc"
        state="done"
        data={{ summary: 'Latest CV', sections: [] }}
        runHistory={runHistory}
        historyIndex={1}
        onHistoryIndexChange={onHistoryIndexChange}
      />,
    );

    expect(screen.getByText(/2k tokens used to generate this/i)).toBeInTheDocument();
  });
});
