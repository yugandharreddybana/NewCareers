import { describe, expect, it } from 'vitest';
import { joinDescriptionBullets, splitDescriptionBullets } from './profileTextFormat';

describe('splitDescriptionBullets', () => {
  it('keeps hard bullets separate and joins a wrapped continuation', () => {
    const text = [
      '• Built the matching pipeline',
      'for Irish roles',
      '- Cut review time by 30%',
    ].join('\n');

    expect(splitDescriptionBullets(text)).toEqual([
      'Built the matching pipeline for Irish roles',
      'Cut review time by 30%',
    ]);
  });

  it('round-trips joined bullets', () => {
    const bullets = ['Shipped CV import', 'Kept profile links intact'];
    expect(splitDescriptionBullets(joinDescriptionBullets(bullets))).toEqual(bullets);
  });
});
