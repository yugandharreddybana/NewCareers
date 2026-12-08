import { isLikelyValidUrl, normalizeUrl } from '../../../lib/normalizeUrl';
import type { ProfileData, ProfileEditorResponse } from '../../../types/profileData';
import type { NavEntry, SectionStatus } from './SectionNav';
import { navSections, type SectionId } from './sections';

export type EditorMeta = {
  sectionOrder: string[];
  levelsFrom: string | null;
  levelsTo: string | null;
  targetRoles: string[];
  techStack: string[];
  workTypes: string[];
  salaryMin: number | null;
  salaryMax: number | null;
  salaryCurrency: string | null;
  remotePolicy: string | null;
  hybridOnsiteDays: string | null;
  availability: string | null;
  sponsorshipRequired: boolean | null;
  openToRemote: boolean | null;
  experienceLevel: string | null;
  jobDomain: string | null;
  goalLocation: string | null;
};

export type ProfileDraftState = {
  data: ProfileData;
  meta: EditorMeta;
};

const trimOrEmpty = (v: string | null | undefined): string => (v ?? '').trim();

export function normalizeProfileData(data: ProfileData | null | undefined): ProfileData {
  const d = data ?? ({} as ProfileData);
  return {
    basics: {
      name: d.basics?.name ?? '',
      headline: d.basics?.headline ?? '',
      email: d.basics?.email ?? '',
      phoneCountryCode: d.basics?.phoneCountryCode ?? '',
      phoneNumber: d.basics?.phoneNumber ?? '',
      website: d.basics?.website ?? '',
      city: d.basics?.city ?? '',
      country: d.basics?.country ?? '',
      linkedin: d.basics?.linkedin ?? '',
      github: d.basics?.github ?? '',
      summary: d.basics?.summary ?? '',
    },
    photo: d.photo ?? null,
    skills: Array.isArray(d.skills) ? d.skills : [],
    languages: Array.isArray(d.languages) ? d.languages : [],
    experience: Array.isArray(d.experience) ? d.experience : [],
    projects: Array.isArray(d.projects) ? d.projects : [],
    education: Array.isArray(d.education) ? d.education : [],
    certifications: Array.isArray(d.certifications) ? d.certifications : [],
    publications: Array.isArray(d.publications) ? d.publications : [],
    references: Array.isArray(d.references) ? d.references : [],
    customSections: Array.isArray(d.customSections) ? d.customSections : [],
  };
}

export function normalizeEditorMeta(res: ProfileEditorResponse | null | undefined): EditorMeta {
  return {
    sectionOrder: Array.isArray(res?.sectionOrder) ? res.sectionOrder : [],
    levelsFrom: res?.levelsFrom ?? null,
    levelsTo: res?.levelsTo ?? null,
    targetRoles: Array.isArray(res?.targetRoles) ? res.targetRoles : [],
    techStack: Array.isArray(res?.techStack) ? res.techStack : [],
    workTypes: Array.isArray(res?.workTypes) ? res.workTypes : [],
    salaryMin: res?.salaryMin ?? null,
    salaryMax: res?.salaryMax ?? null,
    salaryCurrency: res?.salaryCurrency ?? null,
    remotePolicy: res?.remotePolicy ?? null,
    hybridOnsiteDays: res?.hybridOnsiteDays ?? null,
    availability: res?.availability ?? null,
    sponsorshipRequired: res?.sponsorshipRequired ?? null,
    openToRemote: res?.openToRemote ?? null,
    experienceLevel: res?.experienceLevel ?? null,
    jobDomain: res?.jobDomain ?? null,
    goalLocation: res?.goalLocation ?? null,
  };
}

export function buildDraftFromResponse(res: ProfileEditorResponse): ProfileDraftState {
  return {
    data: normalizeProfileData(res.data),
    meta: normalizeEditorMeta(res),
  };
}

function canonicalForCompare(state: ProfileDraftState): string {
  const b = state.data.basics;
  const normalizedData: ProfileData = {
    ...state.data,
    basics: {
      name: trimOrEmpty(b.name),
      headline: trimOrEmpty(b.headline),
      email: trimOrEmpty(b.email),
      phoneCountryCode: trimOrEmpty(b.phoneCountryCode),
      phoneNumber: trimOrEmpty(b.phoneNumber).replace(/\s+/g, ' '),
      website: trimOrEmpty(b.website),
      city: trimOrEmpty(b.city),
      country: trimOrEmpty(b.country),
      linkedin: trimOrEmpty(b.linkedin),
      github: trimOrEmpty(b.github),
      summary: trimOrEmpty(b.summary),
    },
  };
  const m = state.meta;
  const normalizedMeta = {
    sectionOrder: m.sectionOrder,
    levelsFrom: m.levelsFrom || null,
    levelsTo: m.levelsTo || null,
    targetRoles: m.targetRoles,
    techStack: m.techStack,
    workTypes: m.workTypes,
    salaryMin: m.salaryMin ?? null,
    salaryMax: m.salaryMax ?? null,
    salaryCurrency: m.salaryCurrency || null,
    remotePolicy: trimOrEmpty(m.remotePolicy) || null,
    hybridOnsiteDays: trimOrEmpty(m.hybridOnsiteDays) || null,
    availability: trimOrEmpty(m.availability) || null,
    sponsorshipRequired: m.sponsorshipRequired ?? null,
    openToRemote: m.openToRemote ?? null,
    experienceLevel: trimOrEmpty(m.experienceLevel) || null,
    jobDomain: trimOrEmpty(m.jobDomain) || null,
    goalLocation: trimOrEmpty(m.goalLocation) || null,
  };
  return JSON.stringify({ data: normalizedData, meta: normalizedMeta });
}

export function isDraftDirty(draft: ProfileDraftState, baseline: ProfileDraftState | null): boolean {
  if (!baseline) return false;
  return canonicalForCompare(draft) !== canonicalForCompare(baseline);
}

/** Normalize URLs in basics/projects/certs before sending to the backend on Save. */
export function prepareDataForSave(data: ProfileData): ProfileData {
  return {
    ...data,
    basics: {
      ...data.basics,
      name: data.basics.name.trim(),
      email: data.basics.email.trim(),
      phoneCountryCode: data.basics.phoneCountryCode.trim(),
      phoneNumber: data.basics.phoneNumber.trim(),
      city: data.basics.city.trim(),
      country: data.basics.country.trim(),
      website: normalizeUrl(data.basics.website),
      linkedin: normalizeUrl(data.basics.linkedin),
      github: normalizeUrl(data.basics.github),
    },
    projects: data.projects.map((p) => ({
      ...p,
      link: p.link.trim() ? normalizeUrl(p.link) : '',
    })),
    certifications: data.certifications.map((c) => ({
      ...c,
      link: c.link.trim() ? normalizeUrl(c.link) : '',
    })),
    publications: data.publications.map((p) => ({
      ...p,
      link: p.link.trim() ? normalizeUrl(p.link) : '',
    })),
  };
}

/**
 * Clean, non-blocking validation:
 * - Only Full name and Email are required in The basics.
 * - Phone is optional: empty phone requires NO country code.
 * - URLs accept bare domains as well as http(s):// URLs.
 */
export function validateDraftForSave(
  draft: ProfileDraftState,
  activeSection: SectionId,
): { errors: Record<string, string>; summary: string | null } {
  const b = draft.data.basics;
  const errors: Record<string, string> = {};

  if (activeSection === 'basics') {
    if (!b.name.trim()) errors.name = 'Full name is required';
    if (!b.email.trim()) errors.email = 'Email is required';
  }
  if (b.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(b.email.trim())) {
    errors.email = 'Enter a valid email address';
  }
  if (b.phoneNumber.trim()) {
    if (!b.phoneCountryCode.trim()) {
      errors.phoneCountryCode = 'Select a country code for your phone number';
    }
    if (!/^\+?[\d\s\-()]{7,}$/.test(b.phoneNumber.trim())) {
      errors.phoneNumber = 'Enter a valid phone number';
    }
  }
  if (b.website.trim() && !isLikelyValidUrl(b.website)) {
    errors.website = 'Enter a valid website URL';
  }
  if (b.linkedin.trim() && (!isLikelyValidUrl(b.linkedin) || !/linkedin\.com/i.test(b.linkedin))) {
    errors.linkedin = 'Enter a valid LinkedIn URL';
  }
  if (b.github.trim() && (!isLikelyValidUrl(b.github) || !/github\.com/i.test(b.github))) {
    errors.github = 'Enter a valid GitHub URL';
  }

  if (Object.keys(errors).length === 0) {
    return { errors, summary: null };
  }
  const summary =
    activeSection === 'basics'
      ? 'Fix the highlighted fields below, then click Save.'
      : 'Some contact details in The basics look invalid. Fix them, then click Save.';
  return { errors, summary };
}

function listed(count: number, one: string, many: string, optional: boolean): { status: SectionStatus; note: string } {
  if (count > 0) return { status: 'done', note: `${count} ${count === 1 ? one : many}` };
  return { status: optional ? 'empty' : 'warn', note: optional ? 'Optional · none yet' : 'None yet' };
}

function isSectionModified(
  id: SectionId,
  draft: ProfileDraftState,
  baseline: ProfileDraftState | null,
): boolean {
  if (!baseline) return false;
  const d = draft.data;
  const b = baseline.data;
  switch (id) {
    case 'basics':
      return (
        trimOrEmpty(d.basics.name) !== trimOrEmpty(b.basics.name) ||
        trimOrEmpty(d.basics.email) !== trimOrEmpty(b.basics.email) ||
        trimOrEmpty(d.basics.phoneCountryCode) !== trimOrEmpty(b.basics.phoneCountryCode) ||
        trimOrEmpty(d.basics.phoneNumber) !== trimOrEmpty(b.basics.phoneNumber) ||
        trimOrEmpty(d.basics.city) !== trimOrEmpty(b.basics.city) ||
        trimOrEmpty(d.basics.country) !== trimOrEmpty(b.basics.country) ||
        trimOrEmpty(d.basics.linkedin) !== trimOrEmpty(b.basics.linkedin) ||
        trimOrEmpty(d.basics.github) !== trimOrEmpty(b.basics.github) ||
        trimOrEmpty(d.basics.website) !== trimOrEmpty(b.basics.website)
      );
    case 'summary':
      return (
        trimOrEmpty(d.basics.headline) !== trimOrEmpty(b.basics.headline) ||
        trimOrEmpty(d.basics.summary) !== trimOrEmpty(b.basics.summary)
      );
    case 'skills':
      return JSON.stringify(d.skills) !== JSON.stringify(b.skills);
    case 'experience':
      return JSON.stringify(d.experience.filter((e) => !e.volunteering)) !==
        JSON.stringify(b.experience.filter((e) => !e.volunteering));
    case 'volunteering':
      return JSON.stringify(d.experience.filter((e) => e.volunteering)) !==
        JSON.stringify(b.experience.filter((e) => e.volunteering));
    case 'projects':
      return JSON.stringify(d.projects) !== JSON.stringify(b.projects);
    case 'education':
      return JSON.stringify(d.education) !== JSON.stringify(b.education);
    case 'certifications':
      return JSON.stringify(d.certifications) !== JSON.stringify(b.certifications);
    case 'publications':
      return JSON.stringify(d.publications) !== JSON.stringify(b.publications);
    case 'references':
      return JSON.stringify(d.references) !== JSON.stringify(b.references);
    case 'languages':
      return JSON.stringify(d.languages) !== JSON.stringify(b.languages);
    case 'target':
      return JSON.stringify({ ...draft.meta, sectionOrder: [] }) !==
        JSON.stringify({ ...baseline.meta, sectionOrder: [] });
    default:
      if (id.startsWith('custom:')) {
        const cid = id.slice('custom:'.length);
        return JSON.stringify(d.customSections.find((c) => c.id === cid)) !==
          JSON.stringify(b.customSections.find((c) => c.id === cid));
      }
      return false;
  }
}

export function buildNavEntries(
  draft: ProfileDraftState,
  baseline: ProfileDraftState | null,
): NavEntry[] {
  const nav = navSections(draft.data.customSections, draft.meta.sectionOrder);
  const basicsAsked = ['name', 'headline', 'email', 'city', 'country', 'summary'] as const;
  const basicsFilled = basicsAsked.filter((f) => (draft.data.basics[f] ?? '').trim()).length;
  const paid = draft.data.experience.filter((e) => !e.volunteering);
  const bare = paid.filter((e) => !e.bullets.trim()).length;
  const words = draft.data.basics.summary.trim()
    ? draft.data.basics.summary.trim().split(/\s+/).length
    : 0;

  const standing: Record<string, { status: SectionStatus; note: string }> = {
    basics: {
      status: basicsFilled === basicsAsked.length ? 'done' : 'warn',
      note: `${basicsFilled} of ${basicsAsked.length} filled in`,
    },
    summary:
      draft.data.basics.headline.trim() && words > 0
        ? { status: 'done', note: `Written · ${words} words` }
        : { status: 'warn', note: !draft.data.basics.headline.trim() ? 'No headline yet' : 'No summary yet' },
    experience:
      paid.length === 0
        ? { status: 'warn', note: 'No roles yet' }
        : {
            status: bare > 0 ? 'warn' : 'done',
            note: `${paid.length} role${paid.length === 1 ? '' : 's'}${bare ? ` · ${bare} without lines` : ''}`,
          },
    volunteering: listed(draft.data.experience.length - paid.length, 'role', 'roles', true),
    projects: listed(draft.data.projects.length, 'project', 'projects', true),
    education: listed(draft.data.education.length, 'entry', 'entries', false),
    certifications: listed(draft.data.certifications.length, 'certification', 'certifications', true),
    publications: listed(draft.data.publications.length, 'publication', 'publications', true),
    references: listed(draft.data.references.length, 'reference', 'references', true),
    skills: listed(draft.data.skills.length, 'skill', 'skills', false),
    languages: listed(draft.data.languages.length, 'language', 'languages', true),
    target: {
      status: draft.meta.levelsFrom && draft.meta.levelsTo ? 'done' : 'empty',
      note:
        draft.meta.levelsFrom && draft.meta.levelsTo
          ? `${draft.meta.levelsFrom}–${draft.meta.levelsTo}`
          : 'Optional · none yet',
    },
  };

  return nav.map((entry) => {
    const dirty = isSectionModified(entry.id, draft, baseline);
    if (entry.id.startsWith('custom:')) {
      const custom = draft.data.customSections.find((c) => `custom:${c.id}` === entry.id);
      return { ...entry, ...listed(custom?.items.length ?? 0, 'item', 'items', true), dirty };
    }
    return {
      ...entry,
      ...(standing[entry.id] ?? { status: 'empty' as const, note: '' }),
      dirty,
    };
  });
}
