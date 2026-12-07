export const SECTIONS = [
  {
    id: 'basics',
    optional: false,
    label: 'Basics',
    title: 'The basics',
    hint: 'How employers can reach you. Only what you choose to show ends up on a resume.',
  },
  {
    id: 'summary',
    optional: false,
    label: 'Headline and summary',
    title: 'Headline and summary',
    hint: 'Your title and a few lines about you: what you do, what you are good at, and what you are looking for.',
  },
  {
    id: 'experience',
    optional: false,
    label: 'Experience',
    title: 'Work experience',
    hint: 'Add the roles you are proud of. Rough bullet points are fine.',
  },
  {
    id: 'volunteering',
    optional: true,
    label: 'Volunteering',
    title: 'Volunteering',
    hint: 'Unpaid work for a cause or community. Shown apart from jobs.',
  },
  {
    id: 'projects',
    optional: true,
    label: 'Projects',
    title: 'Projects',
    hint: 'Side projects, open source, coursework — things you built that show what you can do.',
  },
  {
    id: 'education',
    optional: false,
    label: 'Education',
    title: 'Education',
    hint: 'Degrees and courses. Certifications have a section of their own.',
  },
  {
    id: 'certifications',
    optional: true,
    label: 'Certifications',
    title: 'Certifications',
    hint: 'Certificates and licences, with who issued them and how to check them.',
  },
  {
    id: 'publications',
    optional: true,
    label: 'Publications',
    title: 'Publications',
    hint: 'Papers, articles, books or chapters, cited your way.',
  },
  {
    id: 'references',
    optional: true,
    label: 'References',
    title: 'References',
    hint: 'People who will vouch for you. They stay private unless you include them.',
  },
  {
    id: 'skills',
    optional: false,
    label: 'Skills',
    title: 'Skills',
    hint: 'Type one and press Enter. Attach them to roles under Experience.',
  },
  {
    id: 'languages',
    optional: true,
    label: 'Languages',
    title: 'Languages',
    hint: 'The languages you speak, and how well.',
  },
  {
    id: 'facts',
    optional: true,
    label: 'Facts about me',
    title: 'Facts about me',
    hint: 'What the AI should know about you that the rest of your profile does not say. Never copied onto a resume as a list.',
  },
  {
    id: 'target',
    optional: true,
    label: "Jobs it's for",
    title: "Jobs it's for",
    hint: 'Levels, workplace, and job-search preferences used when scoring postings.',
  },
] as const;

export type SectionId = (typeof SECTIONS)[number]['id'] | `custom:${string}` | 'new';

export type NavSection = {
  id: SectionId;
  optional: boolean;
  label: string;
  title: string;
  hint: string;
};

export function navSections(custom: { id: string; title: string }[], order?: string[]): NavSection[] {
  const customNav: NavSection[] = custom.map((c) => ({
    id: `custom:${c.id}` as SectionId,
    optional: true,
    label: c.title.trim() || 'Untitled section',
    title: c.title.trim() || 'Untitled section',
    hint: 'A section you made. It goes on resumes as written.',
  }));
  const all: NavSection[] = [...SECTIONS, ...customNav];
  if (!order?.length) return all;
  const byId = new Map(all.map((s) => [s.id, s]));
  const ordered = order.flatMap((id) => {
    const found = byId.get(id as SectionId);
    return found ? [found] : [];
  });
  // Append any missing (e.g. target)
  for (const s of all) {
    if (!ordered.some((o) => o.id === s.id)) ordered.push(s);
  }
  return ordered;
}

export function sectionFromParam(value: string | null): SectionId {
  if (!value) return 'basics';
  if (value === 'target') return value;
  if (SECTIONS.some((s) => s.id === value)) return value as SectionId;
  if (value.startsWith('custom:')) return value as SectionId;
  return 'basics';
}

export function sectionHref(id: SectionId): string {
  return `/account/profile?section=${encodeURIComponent(id)}`;
}
