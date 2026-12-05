import { useEffect, useState } from 'react';
import SkillPanel from './SkillPanel';
import toast from 'react-hot-toast';
import type { OutreachData } from '@/types/skills-data';

interface Props { data: OutreachData | null; open: boolean; onClose: () => void; }

export default function OutreachPanel({ data, open, onClose }: Props) {
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    if (msg === null && data?.body) {
      setMsg(data.body);
    }
  }, [data?.body, msg]);

  const text = msg ?? data?.body ?? '';

  if (!data) return null;
  return (
    <SkillPanel title="Draft Outreach" open={open} onClose={onClose}>
      <div className="space-y-4">
        <div className="flex gap-2 items-center">
          <span className="chip-slate capitalize">{data.channel || 'linkedin'}</span>
          <span className="chip-slate capitalize">{data.tone || 'professional'}</span>
          {data.wordCount && data.wordCount > 0 && <span className="text-xs text-on-surface-variant">{data.wordCount} words</span>}
        </div>

        {data.subject && (
          <div>
            <div className="text-xs font-semibold text-on-surface-variant uppercase tracking-wider mb-1">Subject</div>
            <div className="bg-surface-container-low border border-outline-variant rounded-lg p-3 text-sm">{data.subject}</div>
          </div>
        )}

        <div>
          <div className="text-xs font-semibold text-on-surface-variant uppercase tracking-wider mb-1.5">Message (editable)</div>
          <textarea
            className="input min-h-[180px] resize-y text-sm leading-relaxed"
            value={text}
            onChange={e => setMsg(e.target.value)}
          />
        </div>

        <button
          className="btn btn-primary w-full"
          onClick={() => { navigator.clipboard.writeText(text); toast.success('Copied to clipboard'); }}>
          Copy to clipboard
        </button>

        {data.alternatives && data.alternatives.length > 0 && (
          <div>
            <div className="text-xs font-semibold text-on-surface-variant uppercase tracking-wider mb-1.5">Alternatives</div>
            <div className="space-y-2">
              {data.alternatives.map((a, i) => (
                <div key={i} className="bg-surface-container-low border border-outline-variant rounded-lg p-3 text-xs text-on-surface">
                  {a}
                  <button className="ml-2 text-accent-500 hover:underline" onClick={() => setMsg(a)}>Use this</button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </SkillPanel>
  );
}
