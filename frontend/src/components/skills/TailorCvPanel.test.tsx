import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import TailorCvPanel from './TailorCvPanel';
import { server } from '@/test/server';

describe('TailorCvPanel', () => {
  it('renders token usage badge from tokensUsed prop with breakdown tooltip', () => {
    render(
      <TailorCvPanel
        result={{
          summary: 'Tailored summary',
          sections: [{ name: 'Experience', rewritten: 'Built scalable systems' }],
          atsScore: 88,
          humanScore: 82,
          inputTokens: 3200,
          outputTokens: 2800,
        }}
        tokensUsed={6000}
      />,
    );

    const badge = screen.getByText(/6k tokens used to generate this/i);
    expect(badge).toBeInTheDocument();
    expect(badge).toHaveAttribute('title', expect.stringContaining('6,000 tokens used'));
    expect(badge).toHaveAttribute('title', expect.stringContaining('3,200 input / 2,800 output'));
  });

  it('falls back to result.tokensUsed and stays visible across preview and sections views', async () => {
    server.use(
      http.get('*/api/v1/skills/resume/:userJobId/preview', () =>
        HttpResponse.json({
          html: '<html><body><h1>Jane Doe</h1></body></html>',
          tailoredMarkdown: '# Jane Doe',
          baselineMarkdown: '# Jane Doe',
        }),
      ),
    );

    render(
      <TailorCvPanel
        userJobId="job-123"
        result={{
          summary: 'Summary text',
          keywordsAdded: ['TypeScript', 'React'],
          sections: [{ name: 'Skills', rewritten: 'TypeScript, React' }],
          tokensUsed: 4123,
        }}
      />,
    );

    expect(screen.getByText(/4k tokens used to generate this/i)).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByTitle('Tailored resume preview')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /section changes/i }));
    expect(screen.getByText(/4k tokens used to generate this/i)).toBeInTheDocument();
    expect(screen.getByText('Summary text')).toBeInTheDocument();
    expect(screen.getByText(/✓ TypeScript/)).toBeInTheDocument();
  });

  it('hides token badge when tokensUsed is 0 or omitted', () => {
    const { rerender } = render(
      <TailorCvPanel result={{ summary: 'Test', sections: [] }} tokensUsed={0} />,
    );
    expect(screen.queryByText(/tokens used to generate this/i)).not.toBeInTheDocument();

    rerender(<TailorCvPanel result={{ summary: 'Test', sections: [] }} />);
    expect(screen.queryByText(/tokens used to generate this/i)).not.toBeInTheDocument();
  });

  it('fires PDF and DOCX download handlers and renders ATS-ready A4 note', () => {
    const onDownloadPdf = vi.fn();
    const onDownloadDocx = vi.fn();

    render(
      <TailorCvPanel
        result={{
          summary: 'Summary',
          atsScore: 91,
          humanScore: 76,
          sections: [],
        }}
        onDownloadPdf={onDownloadPdf}
        onDownloadDocx={onDownloadDocx}
      />,
    );

    expect(screen.getByText('91')).toBeInTheDocument();
    expect(screen.getByText('76')).toBeInTheDocument();
    expect(screen.getByText(/ATS-ready A4 layout/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /download pdf/i }));
    fireEvent.click(screen.getByRole('button', { name: /download docx/i }));
    expect(onDownloadPdf).toHaveBeenCalledTimes(1);
    expect(onDownloadDocx).toHaveBeenCalledTimes(1);
  });
});
