import { Link } from 'react-router-dom';
import type { NavSection, SectionId } from './sections';
import { sectionHref } from './sections';

export type SectionStatus = 'done' | 'warn' | 'empty';

export type NavEntry = NavSection & { status: SectionStatus; note: string };

const STATUS_MARK: Record<SectionStatus, string> = {
  done: '✓',
  warn: '!',
  empty: '·',
};

export function SectionNav({
  entries,
  current,
}: {
  entries: NavEntry[];
  current: SectionId;
}) {
  return (
    <nav aria-label="Profile sections" className="space-y-1">
      {entries.map((entry) => {
        const active = entry.id === current;
        return (
          <Link
            key={entry.id}
            to={sectionHref(entry.id)}
            className={[ 'flex items-start gap-2 rounded-lg px-3 py-2 text-sm transition-colors', active ? 'bg-[rgb(var(--nc-primary)/0.12)] text-[rgb(var(--nc-primary))]' : 'text-[rgb(var(--nc-on-surface))] hover:bg-[rgb(var(--nc-surface-container-high))]' ].join(' ')}
          >
            <span className={[ 'mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold', entry.status === 'done' ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' : entry.status === 'warn' ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300' : 'bg-[rgb(var(--nc-surface-container-high))] text-[rgb(var(--nc-on-surface-variant))]' ].join(' ')} aria-hidden>
              {STATUS_MARK[entry.status]}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-medium leading-5">{entry.label}</span>
              <span className="block text-xs text-[rgb(var(--nc-on-surface-variant))]">{entry.note}</span>
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
