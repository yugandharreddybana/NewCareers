import SkillPanel from './SkillPanel';
import type { EvaluationData } from '@/types/skills-data';

interface Props { data: EvaluationData | null; open: boolean; onClose: () => void; }

export default function EvaluationPanel({ data, open, onClose }: Props) {
  if (!data) return null;
  const s = data.sections || {};
  return (
    <SkillPanel title="Full Evaluation" open={open} onClose={onClose}>
      <div className="space-y-5">
        {/* Headline */}
        <div className="flex items-center justify-between">
          <div>
            <span className={`chip text-base font-bold px-3 py-1.5 ${badgeColor(data.matchPercent)}`}>
              {data.matchPercent ?? '-'}% match
            </span>
            {data.verdict && <span className="ml-2 text-on-surface-variant">{data.verdict}</span>}
          </div>
          <div className="text-right">
            <div className="text-xs text-on-surface-variant">Overall</div>
            <div className="font-semibold">{data.overallScore ?? '-'} / 100</div>
          </div>
        </div>

        {data.humanSummary && (
          <p className="text-on-surface leading-relaxed border-l-4 border-ink-900 pl-3">{data.humanSummary}</p>
        )}

        {/* Skill chips */}
        {(data.matchedSkills?.length || data.unmatchedSkills?.length) && (
          <Section title="Skills">
            <div className="flex flex-wrap gap-2">
              {(data.matchedSkills || []).map((s) => (
                <span key={s} className="chip-green">✓ {s}</span>
              ))}
              {(data.unmatchedSkills || []).map((s) => (
                <span key={s} className="chip-red">✗ {s}</span>
              ))}
            </div>
          </Section>
        )}

        {/* Sections A-F */}
        {[
          ['Executive Summary',       s.executiveSummary],
          ['Background Match',        s.backgroundMatch],
          ['Positioning Strategy',    s.positioningStrategy],
          ['Compensation & Market',   s.compensationAndMarket],
          ['Tailoring Plan',          s.tailoringPlan],
          ['Interview Prep',          s.interviewPrep],
        ].filter(([,v]) => v).map(([label, text]) => (
          <Section key={label as string} title={label as string}>
            <p className="text-on-surface leading-relaxed whitespace-pre-wrap">{text as string}</p>
          </Section>
        ))}

        {/* CV tips */}
        {data.cvImprovementTips && data.cvImprovementTips.length > 0 && (
          <Section title="CV Improvement Tips">
            <ul className="space-y-2">
              {data.cvImprovementTips.map((t, i) => (
                <li key={i} className="flex gap-2"><span className="text-warn-500 shrink-0">→</span><span className="whitespace-pre-line">{t}</span></li>
              ))}
            </ul>
          </Section>
        )}
      </div>
    </SkillPanel>
  );
}

function badgeColor(p?: number) {
  if (!p) return 'bg-surface-container text-on-surface';
  if (p >= 80) return 'bg-emerald-100 text-emerald-800';
  if (p >= 60) return 'bg-amber-100 text-amber-800';
  return 'bg-rose-100 text-rose-800';
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="text-xs font-semibold text-on-surface-variant uppercase tracking-wider mb-1.5">{title}</h3>
      {children}
    </div>
  );
}
