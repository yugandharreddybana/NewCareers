import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import SkillRunHistoryBar from './SkillRunHistoryBar';

describe('SkillRunHistoryBar', () => {
  it('renders latest and numbered historical runs with token suffixes and fallback from output.tokensUsed', () => {
    const onSelect = vi.fn();
    render(
      <SkillRunHistoryBar
        skillName="tailor-resume"
        selectedIndex={0}
        onSelect={onSelect}
        runs={[
          {
            id: 'r-2',
            createdAt: '2026-12-05T12:00:00Z',
            totalTokens: 4123,
            output: { summary: 'Latest' },
          },
          {
            id: 'r-1',
            createdAt: '2026-12-05T10:00:00Z',
            totalTokens: null,
            output: { summary: 'First', tokensUsed: 3000 },
          },
        ]}
      />,
    );

    expect(screen.getByText(/^Latest · .* · 4k$/)).toBeInTheDocument();
    const run1Btn = screen.getByText(/^Run 1 · .* · 3k$/);
    expect(run1Btn).toBeInTheDocument();

    fireEvent.click(run1Btn);
    expect(onSelect).toHaveBeenCalledWith(1);
  });

  it('omits token suffix when totalTokens and output.tokensUsed are null or 0', () => {
    render(
      <SkillRunHistoryBar
        skillName="cover-letter"
        selectedIndex={1}
        onSelect={vi.fn()}
        runs={[
          { id: 'r-2', createdAt: 'invalid-date', totalTokens: 0, output: {} },
          { id: 'r-1', createdAt: 'invalid-date', totalTokens: null, output: {} },
        ]}
      />,
    );

    expect(screen.getByText('Latest · Saved run')).toBeInTheDocument();
    expect(screen.getByText('Run 1 · Saved run')).toBeInTheDocument();
    expect(screen.getByText(/PDF download uses the selected version/i)).toBeInTheDocument();
  });
});
