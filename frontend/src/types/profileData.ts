/** Rich single-profile editor payload (profile-parity). Stored as JSONB on user_profiles.profile_data. */

export type DateSpan = {
  startYear: number | null;
  startMonth: number | null;
  endYear: number | null;
  endMonth: number | null;
  current: boolean;
};

export type Basics = {
  name: string;
  headline: string;
  email: string;
  phone: string;
  dob: string;
  website: string;
  address: string;
  city: string;
  country: string;
  linkedin: string;
  github: string;
  summary: string;
  showAge: boolean;
};

export type SkillItem = { id: string; name: string; group: string };
export type LanguageItem = { id: string; name: string; level: string };
export type ExperienceItem = DateSpan & {
  id: string;
  role: string;
  company: string;
  location: string;
  descriptor: string;
  volunteering: boolean;
  bullets: string;
  skillIds: string[];
  sort: number;
};
export type ProjectItem = DateSpan & {
  id: string;
  name: string;
  link: string;
  bullets: string;
  skillIds: string[];
  sort: number;
};
export type EducationItem = DateSpan & {
  id: string;
  degree: string;
  school: string;
  notes: string;
  sort: number;
};
export type CertificationItem = {
  id: string;
  name: string;
  issuer: string;
  year: number | null;
  month: number | null;
  expiryYear: number | null;
  expiryMonth: number | null;
  credentialId: string;
  link: string;
  onResumes: boolean;
};
export type PublicationItem = { id: string; citation: string; link: string; onResumes: boolean };
export type ReferenceItem = {
  id: string;
  name: string;
  relation: string;
  company: string;
  email: string;
  phone: string;
};
export type CustomItem = DateSpan & {
  id: string;
  title: string;
  subtitle: string;
  details: string;
  link: string;
  onResumes: boolean;
};
export type CustomSection = {
  id: string;
  title: string;
  format: string;
  countsAs: string;
  items: CustomItem[];
};
export type FactItem = { id: string; text: string };
export type Photo = { dataUrl?: string; contentType?: string } | null;

export type ProfileData = {
  basics: Basics;
  photo: Photo;
  skills: SkillItem[];
  languages: LanguageItem[];
  experience: ExperienceItem[];
  projects: ProjectItem[];
  education: EducationItem[];
  certifications: CertificationItem[];
  publications: PublicationItem[];
  references: ReferenceItem[];
  customSections: CustomSection[];
  facts: FactItem[];
};

export type Workplace = {
  mode?: string;
  country?: string;
  city?: string;
  openToRemote?: boolean;
} | null;

export type ProfileEditorResponse = {
  data: ProfileData;
  sectionOrder: string[];
  levelsFrom?: string | null;
  levelsTo?: string | null;
  workplace?: Workplace;
  activeCvFileName?: string | null;
  activeCvId?: string | null;
  version?: number;
  targetRoles?: string[];
  techStack?: string[];
  workTypes?: string[];
  salaryMin?: number | null;
  salaryMax?: number | null;
  salaryCurrency?: string | null;
  remotePolicy?: string | null;
  hybridOnsiteDays?: string | null;
  availability?: string | null;
  sponsorshipRequired?: boolean | null;
  openToRemote?: boolean | null;
  experienceLevel?: string | null;
  jobDomain?: string | null;
  goalLocation?: string | null;
  completenessScore?: number;
};

export type ImportedProfile = {
  basics: Partial<Basics>;
  skills: { name: string; found: boolean }[];
  languages: LanguageItem[];
  experience: Array<{
    role: string;
    company: string;
    location: string;
    descriptor: string;
    volunteering: boolean;
    bullets: string;
    skills: string[];
    startYear: number | null;
    startMonth: number | null;
    endYear: number | null;
    endMonth: number | null;
    current: boolean;
    unverified: string[];
  }>;
  projects: Array<{
    name: string;
    link: string;
    bullets: string;
    skills: string[];
    startYear: number | null;
    startMonth: number | null;
    endYear: number | null;
    endMonth: number | null;
    current: boolean;
    unverified: string[];
  }>;
  education: Array<{
    degree: string;
    school: string;
    notes: string;
    startYear: number | null;
    startMonth: number | null;
    endYear: number | null;
    endMonth: number | null;
    current: boolean;
    unverified: string[];
  }>;
  certifications: Array<{
    name: string;
    issuer: string;
    year: number | null;
    month: number | null;
    expiryYear: number | null;
    expiryMonth: number | null;
    credentialId: string;
    link: string;
    unverified: string[];
  }>;
  publications: Array<{ citation: string; link: string; unverified: string[] }>;
  references: Array<{
    name: string;
    relation: string;
    company: string;
    email: string;
    phone: string;
    unverified: string[];
  }>;
  leftOut: string[];
  levels: { from: string; to: string } | null;
};

export type ImportStartResponse = {
  jobId: string;
  profile: ImportedProfile;
  readWith: string;
};

export const emptyBasics = (): Basics => ({
  name: '',
  headline: '',
  email: '',
  phone: '',
  dob: '',
  website: '',
  address: '',
  city: '',
  country: '',
  linkedin: '',
  github: '',
  summary: '',
  showAge: false,
});

export const emptyProfileData = (): ProfileData => ({
  basics: emptyBasics(),
  photo: null,
  skills: [],
  languages: [],
  experience: [],
  projects: [],
  education: [],
  certifications: [],
  publications: [],
  references: [],
  customSections: [],
  facts: [],
});

export function profileStrength(data: ProfileData): { percent: number; hint: string } {
  const b = data.basics;
  const required = ['name', 'headline', 'email', 'city', 'country', 'summary'] as const;
  const filled = required.filter((k) => (b[k] ?? '').trim()).length;
  const paid = data.experience.filter((e) => !e.volunteering).length;
  const percent = Math.round(
    (filled / required.length) * 40 +
      (paid > 0 ? 30 : 0) +
      (data.education.length > 0 ? 15 : 0) +
      (data.skills.length > 0 ? 15 : 0),
  );
  const hint =
    percent === 100
      ? 'All set. The optional sections are there if they help.'
      : percent >= 90
        ? 'Looking great. The AI has plenty to work with.'
        : percent >= 50
          ? 'Nice progress. A bit more detail makes tailoring sharper.'
          : 'A good start. Experience matters most.';
  return { percent, hint };
}

export function formatDateRange(span: DateSpan): string {
  const fmt = (y: number | null, m: number | null) => {
    if (y == null) return '';
    if (m == null) return String(y);
    return new Intl.DateTimeFormat('en-US', { year: 'numeric', month: 'short', timeZone: 'UTC' }).format(
      Date.UTC(y, m - 1, 1),
    );
  };
  const start = fmt(span.startYear, span.startMonth);
  const end = span.current ? 'Present' : fmt(span.endYear, span.endMonth);
  return [start, end].filter(Boolean).join(' – ');
}

export function newId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}
