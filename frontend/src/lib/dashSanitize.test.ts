import { describe, expect, it } from 'vitest';
import { sanitizeDashes, sanitizeDashesDeep } from './dashSanitize';

describe('dashSanitize', () => {
  it('replaces em and en dashes', () => {
    expect(sanitizeDashes('A\u2014B')).toBe('A - B');
    expect(sanitizeDashes('15\u201320')).toBe('15-20');
  });

  it('walks nested skill output', () => {
    const cleaned = sanitizeDashesDeep({
      summary: 'Strong fit\u2014apply soon',
      tips: ['Gap\u2014Kafka', 'Range 1\u20132'],
    });
    expect(cleaned).toEqual({
      summary: 'Strong fit - apply soon',
      tips: ['Gap - Kafka', 'Range 1-2'],
    });
  });
});
