import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import { cn } from '@/lib/utils';
import {
  filterCountries,
  resolveCountry,
  type CountryDialEntry,
} from './countryCodes';

type Props = {
  /** Stored dial code, e.g. `+353` (backend phoneCountryCode). */
  value: string;
  onChange: (dial: string, country: CountryDialEntry) => void;
  disabled?: boolean;
  className?: string;
  'aria-invalid'?: boolean;
};

export function PhoneCountrySelect({
  value,
  onChange,
  disabled,
  className,
  'aria-invalid': ariaInvalid,
}: Props) {
  const listId = useId();
  const searchId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  const selected = useMemo(() => resolveCountry(value), [value]);
  const options = useMemo(() => filterCountries(query), [query]);

  const close = useCallback(() => {
    setOpen(false);
    setQuery('');
    setActiveIndex(0);
  }, []);

  const openMenu = useCallback(() => {
    if (disabled) return;
    setOpen(true);
    const idx = selected
      ? Math.max(0, filterCountries('').findIndex((c) => c.iso === selected.iso))
      : 0;
    setActiveIndex(idx);
  }, [disabled, selected]);

  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => searchRef.current?.focus(), 0);
    return () => window.clearTimeout(t);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) close();
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open, close]);

  useEffect(() => {
    if (!open) return;
    const el = listRef.current?.querySelector<HTMLElement>(`[data-index="${activeIndex}"]`);
    // jsdom has no scrollIntoView — guard for tests / older engines
    el?.scrollIntoView?.({ block: 'nearest' });
  }, [activeIndex, open, options]);

  const pick = useCallback(
    (country: CountryDialEntry) => {
      onChange(country.dial, country);
      close();
    },
    [onChange, close],
  );

  const onTriggerKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;
    if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      openMenu();
    }
  };

  const onSearchKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((i) => Math.min(i + 1, Math.max(0, options.length - 1)));
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((i) => Math.max(i - 1, 0));
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      const hit = options[activeIndex];
      if (hit) pick(hit);
    }
  };

  const triggerLabel = selected
    ? `${selected.iso} ${selected.dial}`
    : value.trim() || 'Code';

  return (
    <div ref={rootRef} className={cn('relative shrink-0', className)}>
      <button
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-invalid={ariaInvalid}
        aria-label={
          selected
            ? `Phone country code, ${selected.name} ${selected.dial}`
            : 'Phone country code'
        }
        onClick={() => (open ? close() : openMenu())}
        onKeyDown={onTriggerKeyDown}
        className={cn(
          'inline-flex h-[42px] min-w-[7.25rem] max-w-[8.5rem] items-center justify-center gap-1.5',
          'rounded-lg border bg-surface-container-lowest px-2.5 text-sm text-on-surface',
          'outline-none transition-all duration-150',
          'focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500',
          'disabled:opacity-50 disabled:cursor-not-allowed',
          ariaInvalid ? 'border-danger-500' : 'border-outline-variant',
        )}
      >
        <span className="truncate font-medium tracking-tight">{triggerLabel}</span>
        <span className="material-symbols-outlined text-[18px] text-on-surface-variant shrink-0" aria-hidden>
          expand_more
        </span>
      </button>

      {open ? (
        <div
          className={cn(
            'absolute left-0 z-[11000] mt-1 w-[min(22rem,calc(100vw-2rem))]',
            'rounded-xl border border-outline-variant bg-surface-container-lowest shadow-lg',
            'overflow-hidden',
          )}
          role="presentation"
        >
          <div className="border-b border-outline-variant p-2">
            <label htmlFor={searchId} className="sr-only">
              Search countries
            </label>
            <input
              ref={searchRef}
              id={searchId}
              type="search"
              autoComplete="off"
              placeholder="e.g., Ireland or +353"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActiveIndex(0);
              }}
              onKeyDown={onSearchKeyDown}
              className={cn(
                'w-full h-9 rounded-lg border border-outline-variant bg-surface-container-low',
                'px-3 text-sm text-on-surface placeholder:text-on-surface-variant',
                'outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500',
              )}
            />
          </div>
          <ul
            ref={listRef}
            id={listId}
            role="listbox"
            aria-label="Country dialing codes"
            className="max-h-64 overflow-y-auto overscroll-contain py-1"
          >
            {options.length === 0 ? (
              <li className="px-3 py-2 text-sm text-on-surface-variant">No countries match</li>
            ) : (
              options.map((c, index) => {
                const isActive = index === activeIndex;
                const isSelected = selected?.iso === c.iso;
                return (
                  <li
                    key={c.iso}
                    id={`${listId}-${c.iso}`}
                    role="option"
                    aria-selected={isSelected}
                    data-index={index}
                    className={cn(
                      'flex cursor-pointer items-center justify-between gap-3 px-3 py-2 text-sm',
                      isActive && 'bg-surface-container-high',
                      isSelected && 'text-primary font-medium',
                      !isActive && 'hover:bg-surface-container-high/70',
                    )}
                    onMouseEnter={() => setActiveIndex(index)}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      pick(c);
                    }}
                  >
                    <span className="min-w-0 truncate">
                      <span aria-hidden className="mr-1.5 text-xs font-mono text-on-surface-variant">
                        {c.iso}
                      </span>
                      {c.name}
                    </span>
                    <span className="shrink-0 text-on-surface-variant tabular-nums">{c.dial}</span>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
