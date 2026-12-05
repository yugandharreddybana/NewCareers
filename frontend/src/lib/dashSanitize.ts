/** Unicode em dash (U+2014) and en dash (U+2013) must never reach UI copy. */
const EM_DASH = '\u2014';
const EN_DASH = '\u2013';

/** Replace em dashes with ` - ` and en dashes with `-`. */
export function sanitizeDashes(text: string | null | undefined): string {
  if (!text) return text ?? '';
  if (!text.includes(EM_DASH) && !text.includes(EN_DASH)) return text;
  let out = '';
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i];
    if (c === EM_DASH) out += ' - ';
    else if (c === EN_DASH) out += '-';
    else out += c;
  }
  return out;
}

/** Deep-walk JSON-like values and sanitize every string leaf. */
export function sanitizeDashesDeep<T>(value: T): T {
  if (value == null) return value;
  if (typeof value === 'string') return sanitizeDashes(value) as T;
  if (Array.isArray(value)) {
    return value.map(item => sanitizeDashesDeep(item)) as T;
  }
  if (typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const [key, child] of Object.entries(obj)) {
      out[key] = sanitizeDashesDeep(child);
    }
    return out as T;
  }
  return value;
}
