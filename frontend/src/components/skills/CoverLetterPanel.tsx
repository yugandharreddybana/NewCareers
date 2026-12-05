import { useState } from 'react';
import { Copy, CheckCircle2, FileText, FileDown } from 'lucide-react';
import { formatSkillTokens, formatTokenBreakdown } from '@/lib/formatSkillTokens';

interface CoverLetterOutput {
  letter: string;
  toneIndicator?: string;
  personalisationHighlights?: string[];
  wordCount?: number;
  tokensUsed?: number;
  inputTokens?: number;
  outputTokens?: number;
  subject?: string;
}

interface Props {
  data: CoverLetterOutput;
  tokensUsed?: number;
  onDownloadPdf?: () => void;
}

function splitParagraphs(letter: string): string[] {
  return letter
    .split(/\n\n+/)
    .map(p => p.trim())
    .filter(Boolean);
}

export function CoverLetterPanel({ data, tokensUsed, onDownloadPdf }: Props) {
  const [copied, setCopied] = useState(false);

  const resolvedTokens = tokensUsed ?? data.tokensUsed;
  const tokenLabel = formatSkillTokens(resolvedTokens);
  const tokenTitle = formatTokenBreakdown(resolvedTokens, data.inputTokens, data.outputTokens);
  const paragraphs = splitParagraphs(data.letter);

  const copyLetter = () => {
    navigator.clipboard.writeText(data.letter);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-4">
      {/* Meta row */}
      <div className="flex items-center gap-2 flex-wrap">
        {data.wordCount != null && (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-700 text-xs font-semibold">
            <FileText size={11} /> {data.wordCount} words
          </span>
        )}
        {data.toneIndicator && (
          <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-surface-container-low border border-outline-variant text-on-surface-variant text-xs font-semibold">
            🎯 {data.toneIndicator}
          </span>
        )}
        {tokenLabel && (
          <span
            className="inline-flex items-center px-2.5 py-1 rounded-lg bg-violet-50 border border-violet-200 text-violet-700 text-xs font-semibold"
            title={tokenTitle ?? tokenLabel}
            aria-label={tokenTitle ?? tokenLabel}
          >
            {tokenLabel}
          </span>
        )}

        <div className="ml-auto flex items-center gap-2">
          <button
            onClick={copyLetter}
            type="button"
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-surface-container-lowest border border-outline-variant text-on-surface-variant hover:text-brand-600 hover:border-brand-300 text-xs font-semibold transition-all"
          >
            {copied ? <CheckCircle2 size={12} className="text-emerald-500" /> : <Copy size={12} />}
            {copied ? 'Copied!' : 'Copy Letter'}
          </button>

          {onDownloadPdf && (
            <button
              onClick={onDownloadPdf}
              type="button"
              className="btn btn-primary !px-3 !py-1 text-xs"
            >
              <FileDown size={12} />
              Download PDF
            </button>
          )}
        </div>
      </div>

      {/* Letter body */}
      <div className="bg-surface-container-low border border-outline-variant rounded-xl p-5 text-sm text-on-surface leading-relaxed font-sans space-y-4">
        {paragraphs.map((paragraph, index) => (
          <p key={index} className="m-0 whitespace-pre-line">
            {paragraph}
          </p>
        ))}
      </div>

      {/* Personalisation highlights */}
      {(data.personalisationHighlights?.length ?? 0) > 0 && (
        <div>
          <p className="text-xs font-semibold text-on-surface-variant uppercase tracking-wide mb-2">
            What makes this personal
          </p>
          <ul className="space-y-1">
            {data.personalisationHighlights!.map((h, i) => (
              <li key={i} className="flex items-start gap-2 text-xs text-on-surface-variant">
                <span className="mt-0.5 text-emerald-500 shrink-0">✓</span>
                {h}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export default CoverLetterPanel;
