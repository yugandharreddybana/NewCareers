import { describe, expect, it } from 'vitest';
import {
  COUNTRY_CODES,
  filterCountries,
  findCountryByDial,
  normalizeDial,
  resolveCountry,
} from './countryCodes';

describe('countryCodes', () => {
  it('exposes only real dial codes (no +999 padding)', () => {
    expect(COUNTRY_CODES).toContain('+353');
    expect(COUNTRY_CODES).toContain('+91');
    expect(COUNTRY_CODES).not.toContain('+999');
  });

  it('prefers US for shared +1 dial code', () => {
    expect(findCountryByDial('+1')?.iso).toBe('US');
    expect(resolveCountry('+1')?.name).toBe('United States');
  });

  it('resolves Ireland and India by dial', () => {
    expect(resolveCountry('+353')?.iso).toBe('IE');
    expect(resolveCountry('+91')?.iso).toBe('IN');
  });

  it('filters by name, iso, or digits', () => {
    expect(filterCountries('ireland').map((c) => c.iso)).toContain('IE');
    expect(filterCountries('IN').some((c) => c.iso === 'IN')).toBe(true);
    expect(filterCountries('353').some((c) => c.dial === '+353')).toBe(true);
  });

  it('normalizes dial strings', () => {
    expect(normalizeDial('353')).toBe('+353');
    expect(normalizeDial('+91')).toBe('+91');
  });
});
