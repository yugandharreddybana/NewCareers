import { memo, type MouseEvent } from 'react';
import { Link } from 'react-router-dom';
import { DragDropContext, Draggable, Droppable, type DropResult } from '@hello-pangea/dnd';
import type { NavSection, SectionId } from './sections';
import { sectionHref } from './sections';

export type SectionStatus = 'done' | 'warn' | 'empty';

export type NavEntry = NavSection & {
  status: SectionStatus;
  note: string;
  dirty?: boolean;
};

const STATUS_MARK: Record<SectionStatus, string> = {
  done: '✓',
  warn: '!',
  empty: '·',
};

function SectionItem({
  entry,
  index,
  active,
  onNavigate,
}: {
  entry: NavEntry;
  index: number;
  active: boolean;
  onNavigate?: (to: string, e: MouseEvent<HTMLAnchorElement>) => void;
}) {
  return (
    <Draggable draggableId={entry.id} index={index}>
      {(provided, snapshot) => {
        const isDragging = snapshot.isDragging;
        return (
          <div
            ref={provided.innerRef}
            style={{
              ...(provided.draggableProps.style as React.CSSProperties),
              opacity: isDragging ? 0.65 : 1,
            }}
            {...provided.draggableProps}
            className={[
              'flex items-start gap-2 rounded-xl px-2.5 py-2 text-sm transition-colors select-none',
              active
                ? 'bg-[rgb(var(--nc-primary)/0.12)] text-[rgb(var(--nc-on-surface))] ring-1 ring-[rgb(var(--nc-primary)/0.35)]'
                : 'hover:bg-[rgb(var(--nc-surface-container-high)/0.65)]',
              isDragging ? 'shadow-lg bg-[rgb(var(--nc-surface-container))]' : '',
            ].join(' ')}
          >
            <span
              {...provided.dragHandleProps}
              className="mt-1 shrink-0 cursor-grab active:cursor-grabbing text-[rgb(var(--nc-on-surface-variant))] hover:text-[rgb(var(--nc-on-surface))]"
              aria-label={`Reorder ${entry.label}`}
              title="Drag to reorder"
            >
              ⠿
            </span>
            <Link
              to={sectionHref(entry.id)}
              className="flex items-start gap-2 flex-1 min-w-0"
              onClick={(e) => {
                if (isDragging) {
                  e.preventDefault();
                  return;
                }
                onNavigate?.(sectionHref(entry.id), e);
              }}
            >
              <span
                className={[
                  'mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold',
                  entry.status === 'done'
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : entry.status === 'warn'
                    ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                    : 'bg-[rgb(var(--nc-surface-container-high))] text-[rgb(var(--nc-on-surface-variant))]',
                ].join(' ')}
                aria-hidden
              >
                {STATUS_MARK[entry.status]}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5 font-medium leading-5">
                  <span className="truncate">{entry.label}</span>
                  {entry.dirty ? (
                    <span
                      className="inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500"
                      title="Unsaved changes"
                      aria-label="Unsaved changes"
                    />
                  ) : null}
                </span>
                <span className="block truncate text-xs text-[rgb(var(--nc-on-surface-variant))]">
                  {entry.note}
                </span>
              </span>
            </Link>
          </div>
        );
      }}
    </Draggable>
  );
}

export const SectionNav = memo(function SectionNav({
  entries,
  activeId,
  onReorder,
  onNavigate,
}: {
  entries: NavEntry[];
  activeId?: SectionId | undefined;
  onReorder: (newOrder: SectionId[]) => void;
  onNavigate?: (to: string, e: MouseEvent<HTMLAnchorElement>) => void;
}) {
  const onDragEnd = (result: DropResult) => {
    const { destination, source } = result;
    if (!destination || source.index === destination.index) return;

    const next = [...entries];
    const [removed] = next.splice(source.index, 1);
    if (!removed) return;
    next.splice(destination.index, 0, removed);
    onReorder(next.map((e) => e.id));
  };

  return (
    <DragDropContext enableDefaultSensors={true} onDragEnd={onDragEnd}>
      <Droppable droppableId="section-list">
        {(provided) => (
          <nav
            ref={provided.innerRef}
            {...provided.droppableProps}
            className="space-y-1"
            aria-label="Profile sections"
          >
            {entries.map((entry, index) => (
              <SectionItem
                key={entry.id}
                entry={entry}
                index={index}
                active={activeId === entry.id}
                {...(onNavigate ? { onNavigate } : {})}
              />
            ))}
            {provided.placeholder}
          </nav>
        )}
      </Droppable>
    </DragDropContext>
  );
});
