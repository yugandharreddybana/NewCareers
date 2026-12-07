export function MonthYearField({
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
  return (
    <label className="block text-sm">
      <span className="mb-1 block text-[rgb(var(--nc-on-surface-variant))]">{label}</span>
      <div className="flex gap-2">
        <select
          className="nc-input"
          disabled={disabled}
          value={month ?? ''}
          onChange={(e) => {
            const val = e.target.value ? Number(e.target.value) : null;
            onChange(year, val);
          }}
        >
          <option value="">Month</option>
          {Array.from({ length: 12 }, (_, i) => (
            <option key={i + 1} value={i + 1}>
              {new Date(2000, i, 1).toLocaleString('en', { month: 'short' })}
            </option>
          ))}
        </select>
        <input
          className="nc-input w-24"
          type="number"
          disabled={disabled}
          min={minYear}
          max={maxYear}
          placeholder="Year"
          value={year ?? ''}
          onChange={(e) => {
            const val = e.target.value ? Number(e.target.value) : null;
            onChange(val, month);
          }}
        />
      </div>
      <p className="mt-1 text-xs text-[rgb(var(--nc-on-surface-variant))]">
        Tip: enter dates as YYYY-MM if the picker is unavailable
      </p>
    </label>
  );
}

export function Field({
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
  return (
    <label className={wide ? 'block text-sm sm:col-span-2' : 'block text-sm'}>
      <span className="mb-1 block text-[rgb(var(--nc-on-surface-variant))]">{label}</span>
      <input
        className="nc-input w-full"
        type={type}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
      />
      {hint ? <span className="mt-1 block text-xs text-amber-700 dark:text-amber-300">{hint}</span> : null}
    </label>
  );
}

export function TextArea({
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
  return (
    <label className="block text-sm">
      <span className="mb-1 block text-[rgb(var(--nc-on-surface-variant))]">{label}</span>
      <textarea
        className="nc-input w-full"
        rows={rows}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}
