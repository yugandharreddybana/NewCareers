import { memo, useCallback, type ReactNode } from 'react';
import { Input } from '@/components/ui/Input';

export function shallowEqualSkipFunctions(
  prev: Record<string, unknown>,
  next: Record<string, unknown>,
): boolean {
  const keys = Object.keys(prev);
  if (keys.length !== Object.keys(next).length) return false;
  return keys.every((k) => {
    const pv = prev[k];
    const nv = next[k];
    if (typeof pv === 'function' || typeof nv === 'function') return true;
    return Object.is(pv, nv);
  });
}

export function ItemCard({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col gap-4 rounded-xl border border-[rgb(var(--nc-outline-variant))] bg-[rgb(var(--nc-surface-container-lowest))] p-4">
      {children}
    </div>
  );
}

export function AddItemButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="mt-1 inline-flex items-center self-start rounded-lg border border-[rgb(var(--nc-outline-variant))] bg-[rgb(var(--nc-surface-container-lowest))] px-3.5 py-2 text-sm font-medium text-[rgb(var(--nc-on-surface))] transition-colors hover:bg-[rgb(var(--nc-surface-container-high))]"
    >
      {children}
    </button>
  );
}

export const TextInput = memo(function TextInput({
  label,
  value,
  onChange,
  type = 'text',
  wide,
  placeholder,
  required,
  error,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  wide?: boolean;
  placeholder?: string | undefined;
  required?: boolean | undefined;
  error?: string | undefined;
}) {
  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => onChange(e.target.value),
    [onChange],
  );

  return (
    <div className={wide ? 'min-w-0 sm:col-span-2' : 'min-w-0'}>
      <Input
        label={label}
        type={type}
        value={value}
        onChange={handleChange}
        className="w-full"
        {...(placeholder !== undefined ? { placeholder } : {})}
        {...(required !== undefined ? { required } : {})}
        {...(error ? { error } : {})}
      />
    </div>
  );
}, shallowEqualSkipFunctions);

export const TextAreaField = memo(function TextAreaField({
  label,
  value,
  onChange,
  rows = 5,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  rows?: number;
  placeholder?: string;
}) {
  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLTextAreaElement>) => onChange(e.target.value),
    [onChange],
  );

  return (
    <label className="block text-sm">
      <span className="mb-1.5 block font-medium text-text-primary">{label}</span>
      <textarea
        className="w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-3.5 py-2.5 text-sm text-on-surface placeholder:text-on-surface-variant outline-none transition-all duration-150 focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
        rows={rows}
        value={value}
        placeholder={placeholder}
        onChange={handleChange}
      />
    </label>
  );
}, shallowEqualSkipFunctions);

export const DateRangeFields = memo(function DateRangeFields({
  label,
  year,
  month,
  onChange,
  disabled,
  minYear = 1900,
  maxYear = new Date().getFullYear() + 5,
}: {
  label: string;
  year: number | null;
  month: number | null;
  onChange: (year: number | null, month: number | null) => void;
  disabled?: boolean;
  minYear?: number;
  maxYear?: number;
}) {
  const handleMonthChange = useCallback(
    (e: React.ChangeEvent<HTMLSelectElement>) => {
      const val = e.target.value ? Number(e.target.value) : null;
      onChange(year, val);
    },
    [onChange, year],
  );

  const handleYearChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const val = e.target.value ? Number(e.target.value) : null;
      onChange(val, month);
    },
    [onChange, month],
  );

  return (
    <label className="block text-sm">
      <span className="mb-1.5 block font-medium text-text-primary">{label}</span>
      <div className="flex gap-2">
        <select
          className="h-[42px] rounded-lg border border-outline-variant bg-surface-container-lowest px-3 text-sm text-on-surface outline-none transition-all duration-150 focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 disabled:cursor-not-allowed disabled:opacity-50"
          disabled={disabled}
          value={month ?? ''}
          onChange={handleMonthChange}
        >
          <option value="">Month</option>
          {Array.from({ length: 12 }, (_, i) => (
            <option key={i + 1} value={i + 1}>
              {new Date(2000, i, 1).toLocaleString('en', { month: 'short' })}
            </option>
          ))}
        </select>
        <Input
          className="w-28"
          type="number"
          disabled={disabled}
          min={minYear}
          max={maxYear}
          placeholder="e.g., 2022"
          value={year ?? ''}
          onChange={handleYearChange}
        />
      </div>
    </label>
  );
}, shallowEqualSkipFunctions);
