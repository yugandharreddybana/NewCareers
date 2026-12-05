import { describe, expect, it } from 'vitest';
import { HOME_APP_TOUR_STEPS, HOME_TOUR_STORAGE_KEY } from './ProductTour';

describe('HOME_APP_TOUR_STEPS', () => {
  it('covers the post-signup where-to-find-what targets', () => {
    const ids = HOME_APP_TOUR_STEPS.map(s => s.targetId);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toEqual([
      'tour-home-intro',
      'top-matches',
      'nav-jobs',
      'nav-dashboard',
      'nav-account',
      'dashboard-analytics',
    ]);
    for (const step of HOME_APP_TOUR_STEPS) {
      expect(step.title.trim().length).toBeGreaterThan(0);
      expect(step.body.trim().length).toBeGreaterThan(20);
    }
    expect(HOME_TOUR_STORAGE_KEY).toBe('NewCareers_home_tour_done');
  });
});
