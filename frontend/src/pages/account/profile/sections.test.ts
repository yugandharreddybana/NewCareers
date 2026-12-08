import { describe, expect, it } from 'vitest';
import { SECTIONS, navSections } from './sections';

describe('profile section order', () => {
  it('defaults Skills immediately before Experience', () => {
    const ids = SECTIONS.map((s) => s.id);
    expect(ids.indexOf('skills')).toBeLessThan(ids.indexOf('experience'));
    expect(ids.indexOf('summary')).toBeLessThan(ids.indexOf('skills'));
  });

  it('navSections follows default SECTIONS when no custom order is saved', () => {
    const nav = navSections([]);
    expect(nav.map((s) => s.id).slice(0, 4)).toEqual(['basics', 'summary', 'skills', 'experience']);
  });

  it('navSections preserves an explicit saved order', () => {
    const nav = navSections([], ['basics', 'experience', 'skills', 'summary']);
    expect(nav.map((s) => s.id).slice(0, 4)).toEqual(['basics', 'experience', 'skills', 'summary']);
  });
});
