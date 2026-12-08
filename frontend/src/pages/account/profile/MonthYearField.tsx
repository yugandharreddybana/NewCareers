import { memo, useCallback } from 'react';
import { Input } from '@/components/ui/Input';

function shallowEqualSkipFunctions(prev: Record<string, unknown>, next: Record<string, unknown>): boolean {
  const keys = Object.keys(prev);
  if (keys.length !== Object.keys(next).length) return false;
  return keys.every((k) => {
    const pv = prev[k];
    const nv = next[k];
    if (typeof pv === 'function' || typeof nv === 'function') return true;
    return Object.is(pv, nv);
  });
}

export const MonthYearField = memo(function MonthYearField({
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
      <span className="mb-1 block text-[rgb(var(--nc-on-surface-variant))]">{label}</span>
      <div className="flex gap-2">
        <select
          className="input"
          disabled={disabled}
          value={month ?? ''}
          onChange={handleMonthChange}
        >
          <option value="">e.g., Jan</option>
          {Array.from({ length: 12 }, (_, i) => (
            <option key={i + 1} value={i + 1}>
              {new Date(2000, i, 1).toLocaleString('en', { month: 'short' })}
            </option>
          ))}
        </select>
        <Input
          className="w-24"
          type="number"
          disabled={disabled}
          min={minYear}
          max={maxYear}
          placeholder="e.g., 2022"
          value={year ?? ''}
          onChange={handleYearChange}
        />
      </div>
      <p className="mt-1 text-xs text-[rgb(var(--nc-on-surface-variant))]">
        Tip: enter dates as YYYY-MM if the picker is unavailable
      </p>
    </label>
  );
}, shallowEqualSkipFunctions);

export const Field = memo(function Field({
  label,
  value,
  onChange,
  onBlur,
  type = 'text',
  wide,
  placeholder,
  hint,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  onBlur?: () => void;
  type?: string;
  wide?: boolean;
  placeholder?: string;
  hint?: string;
}) {
  const handleChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => onChange(e.target.value), [
    onChange,
  ]);

  return (
    <Input
      label={label}
      type={type}
      value={value}
      placeholder={placeholder}
      onChange={handleChange}
      onBlur={onBlur}
      className="w-full"
      {...(hint ? { hint } : {})}
      {...(wide ? { wrapperClassName: 'sm:col-span-2' } : {})}
    />
  );
}, shallowEqualSkipFunctions);

export const TextArea = memo(function TextArea({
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
  const handleChange = useCallback((e: React.ChangeEvent<HTMLTextAreaElement>) => onChange(e.target.value), [
    onChange,
  ]);

  return (
    <label className="block text-sm">
      <span className="mb-1 block text-[rgb(var(--nc-on-surface-variant))]">{label}</span>
      <textarea
        className="input w-full"
        rows={rows}
        value={value}
        placeholder={placeholder}
        onChange={handleChange}
      />
    </label>
  );
}, shallowEqualSkipFunctions);
