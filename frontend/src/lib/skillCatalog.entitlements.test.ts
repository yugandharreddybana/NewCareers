import { describe, expect, it } from 'vitest';
import {
  excludedSkillsForPlan,
  isSkillEntitled,
  skillsForPlan,
} from '@/lib/skillCatalog';

describe('skill catalog entitlements', () => {
  it('free plan only includes core apply pack', () => {
    const ids = skillsForPlan('FREE').map(s => s.id);
    expect(ids).toEqual(['evaluate', 'tailor-resume', 'cover-letter']);
    expect(isSkillEntitled('prep-interview', 'FREE')).toBe(false);
    expect(isSkillEntitled('scan', 'FREE')).toBe(false);
  });

  it('pro includes interview and pipeline but not elite exclusives', () => {
    expect(isSkillEntitled('prep-interview', 'PRO')).toBe(true);
    expect(isSkillEntitled('compare', 'PRO')).toBe(true);
    expect(isSkillEntitled('linkedin-optimize', 'PRO')).toBe(false);
    expect(isSkillEntitled('scan', 'PRO')).toBe(false);
  });

  it('enterprise excludes nothing product-facing', () => {
    expect(excludedSkillsForPlan('ENTERPRISE')).toEqual([]);
    expect(isSkillEntitled('scan', 'ENTERPRISE')).toBe(true);
  });

  it('prefers allowedSkills from API when provided', () => {
    expect(isSkillEntitled('prep-interview', 'FREE', ['evaluate', 'prep-interview'])).toBe(true);
    expect(isSkillEntitled('cover-letter', 'ENTERPRISE', ['evaluate'])).toBe(false);
  });
});
