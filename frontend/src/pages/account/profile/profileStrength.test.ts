import { describe, expect, it } from 'vitest';
import { emptyProfileData, profileStrength } from '../../../types/profileData';

describe('profileStrength', () => {
  it('scores empty profile low', () => {
    expect(profileStrength(emptyProfileData()).percent).toBe(0);
  });

  it('reaches 100 with required basics, paid role, education and skills', () => {
    const data = emptyProfileData();
    data.basics = {
      ...data.basics,
      name: 'Ada',
      headline: 'Engineer',
      email: 'ada@example.com',
      city: 'Dublin',
      country: 'Ireland',
      summary: 'Builds things.',
    };
    data.experience = [
      {
        id: '1',
        role: 'Engineer',
        company: 'Acme',
        location: '',
        descriptor: '',
        volunteering: false,
        bullets: 'Did stuff',
        skillIds: [],
        startYear: 2020,
        startMonth: 1,
        endYear: null,
        endMonth: null,
        current: true,
        sort: 0,
      },
    ];
    data.education = [
      {
        id: '1',
        degree: 'BSc',
        school: 'UCD',
        notes: '',
        startYear: 2016,
        startMonth: null,
        endYear: 2020,
        endMonth: null,
        current: false,
        sort: 0,
      },
    ];
    data.skills = [{ id: '1', name: 'TypeScript', group: '' }];
    expect(profileStrength(data).percent).toBe(100);
  });
});
