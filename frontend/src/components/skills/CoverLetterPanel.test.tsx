import { fireEvent, render, screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { CoverLetterPanel } from './CoverLetterPanel';

describe('CoverLetterPanel', () => {
  it('renders paragraphs separately and shows token badge', () => {
    render(
      <CoverLetterPanel
        data={{
          letter: 'Dear Manager,\n\nFirst paragraph here.\n\nYours sincerely,\nAlex',
          wordCount: 8,
          toneIndicator: 'Professional & Direct',
        }}
        tokensUsed={4000}
      />,
    );

    expect(screen.getByText('Dear Manager,')).toBeInTheDocument();
    expect(screen.getByText('First paragraph here.')).toBeInTheDocument();
    expect(screen.getByText(/4k tokens used to generate this/i)).toBeInTheDocument();
    expect(screen.getByText(/8 words/i)).toBeInTheDocument();
  });

  it('falls back to data.tokensUsed with input/output breakdown tooltip', () => {
    render(
      <CoverLetterPanel
        data={{
          letter: 'Dear Team,\n\nExcited to contribute.',
          tokensUsed: 3100,
          inputTokens: 1900,
          outputTokens: 1200,
        }}
      />,
    );

    const badge = screen.getByText(/3k tokens used to generate this/i);
    expect(badge).toBeInTheDocument();
    expect(badge).toHaveAttribute('title', expect.stringContaining('3,100 tokens used'));
    expect(badge).toHaveAttribute('title', expect.stringContaining('1,900 input / 1,200 output'));
  });

  it('omits token badge when tokens are 0 or missing and wires copy & download buttons', () => {
    const onDownloadPdf = vi.fn();
    const writeText = vi.spyOn(navigator.clipboard, 'writeText');

    render(
      <CoverLetterPanel
        data={{ letter: 'Hello world', tokensUsed: 0 }}
        onDownloadPdf={onDownloadPdf}
      />,
    );

    expect(screen.queryByText(/tokens used to generate this/i)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /copy letter/i }));
    expect(writeText).toHaveBeenCalledWith('Hello world');
    expect(screen.getByText('Copied!')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /download pdf/i }));
    expect(onDownloadPdf).toHaveBeenCalledTimes(1);
  });
});
