import { memo, useState } from 'react';
import { Input } from '@/components/ui/Input';
import { isLikelyValidUrl } from '../../../lib/normalizeUrl';
import type {
  Basics,
  CertificationItem,
  CustomSection,
  EducationItem,
  ExperienceItem,
  LanguageItem,
  ProjectItem,
  PublicationItem,
  ReferenceItem,
  SkillItem,
} from '../../../types/profileData';
import { formatDateRange, newId } from '../../../types/profileData';
import { PhoneCountrySelect } from './PhoneCountrySelect';
import type { EditorMeta } from './profileDraft';
import {
  AddItemButton,
  DateRangeFields,
  ItemCard,
  shallowEqualSkipFunctions,
  TextAreaField,
  TextInput,
} from './ProfileFormPrimitives';

export { normalizeProfileData as normalizeData } from './profileDraft';

export const BasicsSection = memo(function BasicsSection({
  basics,
  onChange,
  saveErrors,
}: {
  basics: Basics;
  onChange: (b: Basics) => void;
  saveErrors?: Record<string, string> | undefined;
}) {
  const [inlineErrors, setInlineErrors] = useState<Record<string, string>>({});

  const set = (k: keyof Basics, v: string) => {
    onChange({ ...basics, [k]: v });

    const setErr = (field: string, msg: string | null) =>
      setInlineErrors((prev) => {
        if (!msg) {
          const { [field]: _, ...rest } = prev;
          return rest;
        }
        return { ...prev, [field]: msg };
      });

    if (k === 'email') {
      setErr('email', v.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) ? 'Invalid email address' : null);
    } else if (k === 'phoneNumber') {
      setErr(
        'phoneNumber',
        v.trim() && !/^\+?[\d\s\-()]{7,}$/.test(v.trim()) ? 'Invalid phone number' : null,
      );
    } else if (k === 'website') {
      setErr('website', v.trim() && !isLikelyValidUrl(v) ? 'Website must start with http:// or https://' : null);
    } else if (k === 'linkedin') {
      setErr(
        'linkedin',
        v.trim() && (!isLikelyValidUrl(v) || !/linkedin\.com/i.test(v)) ? 'Must be a valid LinkedIn URL' : null,
      );
    } else if (k === 'github') {
      setErr(
        'github',
        v.trim() && (!isLikelyValidUrl(v) || !/github\.com/i.test(v)) ? 'Must be a valid GitHub URL' : null,
      );
    }
  };

  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <TextInput
        label="Full name"
        wide
        required
        value={basics.name}
        onChange={(v) => set('name', v)}
        placeholder="e.g., Alex Morgan"
        error={saveErrors?.name}
      />

      <TextInput
        label="Email"
        type="email"
        required
        value={basics.email}
        onChange={(v) => set('email', v)}
        placeholder="e.g., alex@example.com"
        error={saveErrors?.email ?? inlineErrors.email}
      />

      <div className="min-w-0">
        <label htmlFor="phone-number" className="block text-sm font-medium text-text-primary mb-1.5">
          Phone (optional)
        </label>
        <div className="flex min-w-0 items-center gap-2">
          <PhoneCountrySelect
            value={basics.phoneCountryCode}
            onChange={(dial) => set('phoneCountryCode', dial)}
            aria-invalid={Boolean(saveErrors?.phoneCountryCode)}
          />
          <Input
            id="phone-number"
            type="tel"
            value={basics.phoneNumber}
            onChange={(e) => set('phoneNumber', e.target.value)}
            placeholder="e.g., 87 123 4567"
            className="min-w-0 flex-1"
            wrapperClassName="min-w-0 flex-1"
          />
        </div>
        {(saveErrors?.phoneCountryCode || saveErrors?.phoneNumber || inlineErrors.phoneNumber) && (
          <p className="mt-1 text-xs text-[rgb(var(--nc-error))] dark:text-red-400">
            {saveErrors?.phoneCountryCode ?? saveErrors?.phoneNumber ?? inlineErrors.phoneNumber}
          </p>
        )}
      </div>

      <TextInput label="City" value={basics.city} onChange={(v) => set('city', v)} placeholder="e.g., Dublin" />
      <TextInput label="Country" value={basics.country} onChange={(v) => set('country', v)} placeholder="e.g., Ireland" />

      <TextInput
        label="LinkedIn (optional)"
        wide
        value={basics.linkedin}
        onChange={(v) => set('linkedin', v)}
        placeholder="e.g., https://linkedin.com/in/alexmorgan"
        error={saveErrors?.linkedin ?? inlineErrors.linkedin}
      />
      <TextInput
        label="GitHub (optional)"
        wide
        value={basics.github}
        onChange={(v) => set('github', v)}
        placeholder="e.g., https://github.com/alexmorgan"
        error={saveErrors?.github ?? inlineErrors.github}
      />
      <TextInput
        label="Portfolio website (optional)"
        wide
        type="url"
        value={basics.website}
        onChange={(v) => set('website', v)}
        placeholder="e.g., https://alexmorgan.dev"
        error={saveErrors?.website ?? inlineErrors.website}
      />
    </div>
  );
}, shallowEqualSkipFunctions);

export const SummarySection = memo(function SummarySection({
  basics,
  onChange,
}: {
  basics: Basics;
  onChange: (b: Basics) => void;
}) {
  return (
    <div className="flex flex-col gap-4">
      <TextInput
        label="Headline"
        value={basics.headline}
        onChange={(v) => onChange({ ...basics, headline: v })}
        placeholder="e.g., Senior Full-Stack Engineer | React, Node.js & Cloud Architecture"
      />
      <TextAreaField
        label="Summary"
        value={basics.summary}
        onChange={(v) => onChange({ ...basics, summary: v })}
        rows={8}
        placeholder="e.g., Full-stack engineer with 8+ years building product and platform teams. I specialise in React, Node.js, and cloud systems."
      />
    </div>
  );
}, shallowEqualSkipFunctions);

export const SkillsSection = memo(function SkillsSection({
  items,
  onChange,
}: {
  items: SkillItem[];
  onChange: (items: SkillItem[]) => void;
}) {
  const [draftSkill, setDraftSkill] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState('');

  const addSkills = (raw: string) => {
    const tokens = raw
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    if (tokens.length === 0) return;
    const existing = new Set(items.map((s) => s.name.trim().toLowerCase()));
    const next = [...items];
    for (const token of tokens) {
      if (!existing.has(token.toLowerCase())) {
        existing.add(token.toLowerCase());
        next.push({ id: newId(), name: token, group: '' });
      }
    }
    onChange(next);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2">
        {items.map((s) =>
          editingId === s.id ? (
            <div key={s.id} className="flex items-center gap-1">
              <Input
                className="h-8 px-2.5 text-sm"
                value={editValue}
                onChange={(e) => setEditValue(e.target.value)}
                onBlur={() => {
                  if (editValue.trim()) {
                    onChange(items.map((x) => (x.id === s.id ? { ...x, name: editValue.trim() } : x)));
                  }
                  setEditingId(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                  if (e.key === 'Escape') setEditingId(null);
                }}
                autoFocus
              />
            </div>
          ) : (
            <span
              key={s.id}
              className="inline-flex items-center gap-1 rounded-full border border-[rgb(var(--nc-outline-variant))] bg-[rgb(var(--nc-surface-container-high))] pl-3 pr-1.5 py-1 text-sm text-[rgb(var(--nc-on-surface))]"
            >
              <button
                type="button"
                className="hover:underline"
                onClick={() => {
                  setEditValue(s.name);
                  setEditingId(s.id);
                }}
                title="Edit skill"
              >
                {s.name}
              </button>
              <button
                type="button"
                onClick={() => onChange(items.filter((x) => x.id !== s.id))}
                className="inline-flex h-5 w-5 items-center justify-center rounded-full text-xs text-[rgb(var(--nc-on-surface-variant))] hover:bg-[rgb(var(--nc-surface-container))] hover:text-red-500"
                aria-label={`Remove ${s.name}`}
              >
                ×
              </button>
            </span>
          ),
        )}
      </div>

      <Input
        label="Add skills"
        value={draftSkill}
        onChange={(e) => setDraftSkill(e.target.value)}
        placeholder="e.g., TypeScript, PostgreSQL, System Design — press Enter"
        onKeyDown={(e) => {
          if (e.key !== 'Enter') return;
          e.preventDefault();
          addSkills(draftSkill);
          setDraftSkill('');
        }}
      />
    </div>
  );
}, shallowEqualSkipFunctions);

function ExperienceEditor({
  items,
  volunteering,
  onChange,
}: {
  items: ExperienceItem[];
  volunteering: boolean;
  onChange: (items: ExperienceItem[]) => void;
}) {
  const filtered = items.filter((e) => e.volunteering === volunteering);
  const updateOne = (id: string, patch: Partial<ExperienceItem>) =>
    onChange(items.map((e) => (e.id === id ? { ...e, ...patch } : e)));

  return (
    <div className="space-y-4">
      {filtered.map((e) => (
        <ItemCard key={e.id}>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextInput
              label="Role title"
              value={e.role}
              onChange={(v) => updateOne(e.id, { role: v })}
              placeholder={volunteering ? 'e.g., Mentorship Lead' : 'e.g., Senior Software Engineer'}
            />
            <TextInput
              label={volunteering ? 'Organization' : 'Company'}
              value={e.company}
              onChange={(v) => updateOne(e.id, { company: v })}
              placeholder={volunteering ? 'e.g., Irish Red Cross' : 'e.g., Stripe'}
            />
            <TextInput
              label="Location"
              value={e.location}
              onChange={(v) => updateOne(e.id, { location: v })}
              placeholder="e.g., Dublin, Ireland (Hybrid)"
            />
            <TextInput
              label="Team / Descriptor"
              value={e.descriptor}
              onChange={(v) => updateOne(e.id, { descriptor: v })}
              placeholder={volunteering ? 'e.g., Weekend mentoring programme' : 'e.g., Payments Platform'}
            />
            <DateRangeFields
              label="Start date"
              year={e.startYear}
              month={e.startMonth}
              onChange={(y, m) => updateOne(e.id, { startYear: y, startMonth: m })}
            />
            <DateRangeFields
              label="End date"
              year={e.endYear}
              month={e.endMonth}
              disabled={e.current}
              onChange={(y, m) => updateOne(e.id, { endYear: y, endMonth: m })}
            />
          </div>
          <label className="flex items-center gap-2 text-sm text-[rgb(var(--nc-on-surface))]">
            <input
              type="checkbox"
              checked={e.current}
              onChange={(ev) => updateOne(e.id, { current: ev.target.checked, endYear: null, endMonth: null })}
            />
            Current role
          </label>
          <TextAreaField
            label="Highlights / Achievements (one per line)"
            value={e.bullets}
            onChange={(v) => updateOne(e.id, { bullets: v })}
            placeholder={
              volunteering
                ? 'e.g., Mentored 12 career-changers through weekly portfolio reviews'
                : 'e.g., Led migration of billing pipeline, reducing latency by 40%'
            }
          />
          <div className="flex items-center justify-between text-xs">
            <span className="text-[rgb(var(--nc-on-surface-variant))]">{formatDateRange(e)}</span>
            <button
              type="button"
              className="text-sm font-medium text-red-600 dark:text-red-400 hover:underline"
              onClick={() => onChange(items.filter((x) => x.id !== e.id))}
            >
              Remove
            </button>
          </div>
        </ItemCard>
      ))}
      <AddItemButton
        onClick={() =>
          onChange([
            ...items,
            {
              id: newId(),
              role: '',
              company: '',
              location: '',
              descriptor: '',
              volunteering,
              bullets: '',
              skillIds: [],
              startYear: null,
              startMonth: null,
              endYear: null,
              endMonth: null,
              current: false,
              sort: items.length,
            },
          ])
        }
      >
        + Add {volunteering ? 'volunteering' : 'role'}
      </AddItemButton>
    </div>
  );
}

export const ExperienceSection = memo(function ExperienceSection({
  items,
  onChange,
}: {
  items: ExperienceItem[];
  onChange: (items: ExperienceItem[]) => void;
}) {
  return <ExperienceEditor items={items} volunteering={false} onChange={onChange} />;
}, shallowEqualSkipFunctions);

export const VolunteeringSection = memo(function VolunteeringSection({
  items,
  onChange,
}: {
  items: ExperienceItem[];
  onChange: (items: ExperienceItem[]) => void;
}) {
  return <ExperienceEditor items={items} volunteering onChange={onChange} />;
}, shallowEqualSkipFunctions);

export const ProjectsSection = memo(function ProjectsSection({
  items,
  onChange,
}: {
  items: ProjectItem[];
  onChange: (items: ProjectItem[]) => void;
}) {
  const updateOne = (id: string, patch: Partial<ProjectItem>) =>
    onChange(items.map((e) => (e.id === id ? { ...e, ...patch } : e)));

  return (
    <div className="space-y-4">
      {items.map((p) => (
        <ItemCard key={p.id}>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextInput
              label="Project name"
              value={p.name}
              onChange={(v) => updateOne(p.id, { name: v })}
              placeholder="e.g., OpenTrace Analytics"
            />
            <TextInput
              label="URL"
              value={p.link}
              onChange={(v) => updateOne(p.id, { link: v })}
              placeholder="e.g., https://github.com/alexmorgan/opentrace"
            />
          </div>
          <TextAreaField
            label="Description / Highlights"
            value={p.bullets}
            onChange={(v) => updateOne(p.id, { bullets: v })}
            placeholder="e.g., Built a React + TypeScript dashboard for realtime traces"
          />
          <div className="flex justify-end">
            <button
              type="button"
              className="text-sm font-medium text-red-600 dark:text-red-400 hover:underline"
              onClick={() => onChange(items.filter((x) => x.id !== p.id))}
            >
              Remove
            </button>
          </div>
        </ItemCard>
      ))}
      <AddItemButton
        onClick={() =>
          onChange([
            ...items,
            {
              id: newId(),
              name: '',
              link: '',
              bullets: '',
              skillIds: [],
              startYear: null,
              startMonth: null,
              endYear: null,
              endMonth: null,
              current: false,
              sort: items.length,
            },
          ])
        }
      >
        + Add project
      </AddItemButton>
    </div>
  );
}, shallowEqualSkipFunctions);

export const EducationSection = memo(function EducationSection({
  items,
  onChange,
}: {
  items: EducationItem[];
  onChange: (items: EducationItem[]) => void;
}) {
  const updateOne = (id: string, patch: Partial<EducationItem>) =>
    onChange(items.map((e) => (e.id === id ? { ...e, ...patch } : e)));

  return (
    <div className="space-y-4">
      {items.map((e) => (
        <ItemCard key={e.id}>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextInput
              label="Degree"
              value={e.degree}
              onChange={(v) => updateOne(e.id, { degree: v })}
              placeholder="e.g., B.Sc. in Computer Science"
            />
            <TextInput
              label="School / Institution"
              value={e.school}
              onChange={(v) => updateOne(e.id, { school: v })}
              placeholder="e.g., Trinity College Dublin"
            />
            <DateRangeFields
              label="Start date"
              year={e.startYear}
              month={e.startMonth}
              onChange={(y, m) => updateOne(e.id, { startYear: y, startMonth: m })}
            />
            <DateRangeFields
              label="End date"
              year={e.endYear}
              month={e.endMonth}
              onChange={(y, m) => updateOne(e.id, { endYear: y, endMonth: m })}
            />
          </div>
          <TextAreaField
            label="Notes (Field of study, Grade / GPA, Location)"
            value={e.notes}
            onChange={(v) => updateOne(e.id, { notes: v })}
            rows={3}
            placeholder="e.g., First Class Honours (1.1), Dublin, Ireland"
          />
          <div className="flex justify-end">
            <button
              type="button"
              className="text-sm font-medium text-red-600 dark:text-red-400 hover:underline"
              onClick={() => onChange(items.filter((x) => x.id !== e.id))}
            >
              Remove
            </button>
          </div>
        </ItemCard>
      ))}
      <AddItemButton
        onClick={() =>
          onChange([
            ...items,
            {
              id: newId(),
              degree: '',
              school: '',
              notes: '',
              startYear: null,
              startMonth: null,
              endYear: null,
              endMonth: null,
              current: false,
              sort: items.length,
            },
          ])
        }
      >
        + Add education
      </AddItemButton>
    </div>
  );
}, shallowEqualSkipFunctions);

export const CertificationsSection = memo(function CertificationsSection({
  items,
  onChange,
}: {
  items: CertificationItem[];
  onChange: (items: CertificationItem[]) => void;
}) {
  const updateOne = (id: string, patch: Partial<CertificationItem>) =>
    onChange(items.map((e) => (e.id === id ? { ...e, ...patch } : e)));

  return (
    <div className="space-y-4">
      {items.map((c) => (
        <ItemCard key={c.id}>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextInput
              label="Certification name"
              value={c.name}
              onChange={(v) => updateOne(c.id, { name: v })}
              placeholder="e.g., AWS Certified Solutions Architect"
            />
            <TextInput
              label="Issuing organization"
              value={c.issuer}
              onChange={(v) => updateOne(c.id, { issuer: v })}
              placeholder="e.g., Amazon Web Services"
            />
            <DateRangeFields
              label="Issue date"
              year={c.year}
              month={c.month}
              onChange={(y, m) => updateOne(c.id, { year: y, month: m })}
            />
            <DateRangeFields
              label="Expiry date"
              year={c.expiryYear}
              month={c.expiryMonth}
              onChange={(y, m) => updateOne(c.id, { expiryYear: y, expiryMonth: m })}
            />
            <TextInput
              label="Credential ID"
              value={c.credentialId}
              onChange={(v) => updateOne(c.id, { credentialId: v })}
              placeholder="e.g., AWS-ASA-123456"
            />
            <TextInput
              label="Credential URL"
              value={c.link}
              onChange={(v) => updateOne(c.id, { link: v })}
              placeholder="e.g., https://aws.amazon.com/verification"
            />
          </div>
          <div className="flex items-center justify-between">
            <label className="flex items-center gap-2 text-sm text-[rgb(var(--nc-on-surface))]">
              <input
                type="checkbox"
                checked={c.onResumes}
                onChange={(e) => updateOne(c.id, { onResumes: e.target.checked })}
              />
              Show on resumes
            </label>
            <button
              type="button"
              className="text-sm font-medium text-red-600 dark:text-red-400 hover:underline"
              onClick={() => onChange(items.filter((x) => x.id !== c.id))}
            >
              Remove
            </button>
          </div>
        </ItemCard>
      ))}
      <AddItemButton
        onClick={() =>
          onChange([
            ...items,
            {
              id: newId(),
              name: '',
              issuer: '',
              year: null,
              month: null,
              expiryYear: null,
              expiryMonth: null,
              credentialId: '',
              link: '',
              onResumes: true,
            },
          ])
        }
      >
        + Add certification
      </AddItemButton>
    </div>
  );
}, shallowEqualSkipFunctions);

export const PublicationsSection = memo(function PublicationsSection({
  items,
  onChange,
}: {
  items: PublicationItem[];
  onChange: (items: PublicationItem[]) => void;
}) {
  const updateOne = (id: string, patch: Partial<PublicationItem>) =>
    onChange(items.map((x) => (x.id === id ? { ...x, ...patch } : x)));

  return (
    <div className="space-y-4">
      {items.map((p) => (
        <ItemCard key={p.id}>
          <TextAreaField
            label="Citation"
            value={p.citation}
            onChange={(v) => updateOne(p.id, { citation: v })}
            placeholder="e.g., Morgan, A. (2024). Designing resilient pipelines. IEEE Software."
          />
          <TextInput
            label="Link"
            value={p.link}
            onChange={(v) => updateOne(p.id, { link: v })}
            placeholder="e.g., https://doi.org/10.1109/MS.2024.1234567"
          />
          <div className="flex items-center justify-between">
            <label className="flex items-center gap-2 text-sm text-[rgb(var(--nc-on-surface))]">
              <input
                type="checkbox"
                checked={p.onResumes}
                onChange={(e) => updateOne(p.id, { onResumes: e.target.checked })}
              />
              Show on resumes
            </label>
            <button
              type="button"
              className="text-sm font-medium text-red-600 dark:text-red-400 hover:underline"
              onClick={() => onChange(items.filter((x) => x.id !== p.id))}
            >
              Remove
            </button>
          </div>
        </ItemCard>
      ))}
      <AddItemButton
        onClick={() => onChange([...items, { id: newId(), citation: '', link: '', onResumes: true }])}
      >
        + Add publication
      </AddItemButton>
    </div>
  );
}, shallowEqualSkipFunctions);

export const ReferencesSection = memo(function ReferencesSection({
  items,
  onChange,
}: {
  items: ReferenceItem[];
  onChange: (items: ReferenceItem[]) => void;
}) {
  const updateOne = (id: string, patch: Partial<ReferenceItem>) =>
    onChange(items.map((e) => (e.id === id ? { ...e, ...patch } : e)));

  return (
    <div className="space-y-4">
      {items.map((r) => (
        <ItemCard key={r.id}>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextInput label="Name" value={r.name} onChange={(v) => updateOne(r.id, { name: v })} placeholder="e.g., Jordan Lee" />
            <TextInput label="Relation" value={r.relation} onChange={(v) => updateOne(r.id, { relation: v })} placeholder="e.g., Former Engineering Manager" />
            <TextInput label="Company" value={r.company} onChange={(v) => updateOne(r.id, { company: v })} placeholder="e.g., Intercom" />
            <TextInput label="Email" value={r.email} onChange={(v) => updateOne(r.id, { email: v })} placeholder="e.g., jordan.lee@example.com" />
            <TextInput label="Phone" value={r.phone} onChange={(v) => updateOne(r.id, { phone: v })} placeholder="e.g., +353 86 555 0199" />
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              className="text-sm font-medium text-red-600 dark:text-red-400 hover:underline"
              onClick={() => onChange(items.filter((x) => x.id !== r.id))}
            >
              Remove
            </button>
          </div>
        </ItemCard>
      ))}
      <AddItemButton
        onClick={() =>
          onChange([...items, { id: newId(), name: '', relation: '', company: '', email: '', phone: '' }])
        }
      >
        + Add reference
      </AddItemButton>
    </div>
  );
}, shallowEqualSkipFunctions);

export const LanguagesSection = memo(function LanguagesSection({
  items,
  onChange,
}: {
  items: LanguageItem[];
  onChange: (items: LanguageItem[]) => void;
}) {
  const levels = ['NATIVE', 'C2', 'C1', 'B2', 'B1', 'A2', 'A1'];

  return (
    <div className="space-y-4">
      {items.map((l) => (
        <ItemCard key={l.id}>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextInput
              label="Language"
              value={l.name}
              onChange={(v) => onChange(items.map((x) => (x.id === l.id ? { ...x, name: v } : x)))}
              placeholder="e.g., English"
            />
            <label className="block text-sm">
              <span className="mb-1.5 block font-medium text-text-primary">Level</span>
              <select
                className="h-[42px] w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-3 text-sm text-on-surface outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
                value={l.level}
                onChange={(e) => onChange(items.map((x) => (x.id === l.id ? { ...x, level: e.target.value } : x)))}
                aria-label="Proficiency level"
              >
                {levels.map((lv) => (
                  <option key={lv} value={lv}>
                    {lv}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              className="text-sm font-medium text-red-600 dark:text-red-400 hover:underline"
              onClick={() => onChange(items.filter((x) => x.id !== l.id))}
            >
              Remove
            </button>
          </div>
        </ItemCard>
      ))}
      <AddItemButton onClick={() => onChange([...items, { id: newId(), name: '', level: 'B2' }])}>
        + Add language
      </AddItemButton>
    </div>
  );
}, shallowEqualSkipFunctions);

export const CustomSectionEditor = memo(function CustomSectionEditor({
  section,
  onChange,
  onDelete,
}: {
  section: CustomSection;
  onChange: (section: CustomSection) => void;
  onDelete?: () => void;
}) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0 flex-1">
          <TextInput
            label="Section title"
            value={section.title}
            onChange={(v) => onChange({ ...section, title: v })}
            placeholder="e.g., Awards & recognition"
          />
        </div>
        {onDelete ? (
          <button
            type="button"
            className="h-[42px] shrink-0 rounded-lg border border-red-300 px-3 text-xs font-medium text-red-600 hover:bg-red-50 dark:border-red-800 dark:text-red-400 dark:hover:bg-red-950/40"
            onClick={onDelete}
          >
            Delete section
          </button>
        ) : null}
      </div>

      <div className="space-y-4">
        {section.items.map((item) => (
          <ItemCard key={item.id}>
            <div className="grid gap-4 sm:grid-cols-2">
              <TextInput
                label="Title"
                value={item.title}
                onChange={(v) =>
                  onChange({
                    ...section,
                    items: section.items.map((x) => (x.id === item.id ? { ...x, title: v } : x)),
                  })
                }
                placeholder="e.g., Hackathon finalist — Dublin Tech Summit"
              />
              <TextInput
                label="Subtitle"
                value={item.subtitle}
                onChange={(v) =>
                  onChange({
                    ...section,
                    items: section.items.map((x) => (x.id === item.id ? { ...x, subtitle: v } : x)),
                  })
                }
                placeholder="e.g., Team of 4 · React + FastAPI"
              />
            </div>
            <TextAreaField
              label="Details"
              value={item.details}
              onChange={(v) =>
                onChange({
                  ...section,
                  items: section.items.map((x) => (x.id === item.id ? { ...x, details: v } : x)),
                })
              }
              rows={3}
              placeholder="e.g., Built a prototype in 36 hours; placed top 5 of 40 teams"
            />
            <div className="flex justify-end">
              <button
                type="button"
                className="text-sm font-medium text-red-600 dark:text-red-400 hover:underline"
                onClick={() =>
                  onChange({
                    ...section,
                    items: section.items.filter((x) => x.id !== item.id),
                  })
                }
              >
                Remove
              </button>
            </div>
          </ItemCard>
        ))}
      </div>

      <AddItemButton
        onClick={() =>
          onChange({
            ...section,
            items: [
              ...section.items,
              {
                id: newId(),
                title: '',
                subtitle: '',
                details: '',
                link: '',
                startYear: null,
                startMonth: null,
                endYear: null,
                endMonth: null,
                current: false,
                onResumes: true,
              },
            ],
          })
        }
      >
        + Add item
      </AddItemButton>
    </div>
  );
}, shallowEqualSkipFunctions);

export const TargetSection = memo(function TargetSection({
  meta,
  onChange,
}: {
  meta: EditorMeta;
  onChange: (patch: Partial<EditorMeta>) => void;
}) {
  const [roleDraft, setRoleDraft] = useState('');
  const [techDraft, setTechDraft] = useState('');

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm">
          <span className="mb-1.5 block font-medium text-text-primary">Level from</span>
          <select
            className="h-[42px] w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-3 text-sm text-on-surface outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
            value={meta.levelsFrom ?? ''}
            onChange={(e) => onChange({ levelsFrom: e.target.value || null })}
          >
            <option value="">e.g., mid</option>
            {['intern', 'junior', 'mid', 'senior', 'lead'].map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm">
          <span className="mb-1.5 block font-medium text-text-primary">Level to</span>
          <select
            className="h-[42px] w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-3 text-sm text-on-surface outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
            value={meta.levelsTo ?? ''}
            onChange={(e) => onChange({ levelsTo: e.target.value || null })}
          >
            <option value="">e.g., senior</option>
            {['intern', 'junior', 'mid', 'senior', 'lead'].map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>
        </label>
        <TextInput
          label="Preferred job location"
          value={meta.goalLocation ?? ''}
          onChange={(v) => onChange({ goalLocation: v })}
          placeholder="e.g., Dublin, Ireland or Remote EU"
        />
        <TextInput
          label="Availability"
          value={meta.availability ?? ''}
          onChange={(v) => onChange({ availability: v })}
          placeholder="e.g., 2 weeks notice"
        />
        <TextInput
          label="Salary min"
          type="number"
          value={meta.salaryMin != null ? String(meta.salaryMin) : ''}
          onChange={(v) => onChange({ salaryMin: v ? Number(v) : null })}
          placeholder="e.g., 75000"
        />
        <TextInput
          label="Salary max"
          type="number"
          value={meta.salaryMax != null ? String(meta.salaryMax) : ''}
          onChange={(v) => onChange({ salaryMax: v ? Number(v) : null })}
          placeholder="e.g., 110000"
        />
        <TextInput
          label="Remote policy"
          value={meta.remotePolicy ?? ''}
          onChange={(v) => onChange({ remotePolicy: v })}
          placeholder="e.g., Hybrid 2 days / week"
        />
        <TextInput
          label="Hybrid onsite days"
          type="number"
          value={meta.hybridOnsiteDays ?? ''}
          onChange={(v) => onChange({ hybridOnsiteDays: v })}
          placeholder="e.g., 2"
        />
      </div>

      <div className="flex flex-wrap gap-6 pt-1">
        <label className="flex items-center gap-2 text-sm text-[rgb(var(--nc-on-surface))]">
          <input
            type="checkbox"
            checked={meta.openToRemote === true}
            onChange={(e) => onChange({ openToRemote: e.target.checked })}
          />
          Open to remote
        </label>
        <label className="flex items-center gap-2 text-sm text-[rgb(var(--nc-on-surface))]">
          <input
            type="checkbox"
            checked={meta.sponsorshipRequired === true}
            onChange={(e) => onChange({ sponsorshipRequired: e.target.checked })}
          />
          Needs visa sponsorship
        </label>
      </div>

      <div className="space-y-3">
        <div>
          <span className="mb-1.5 block text-sm font-medium text-text-primary">Target roles</span>
          <div className="mb-2 flex flex-wrap gap-1.5">
            {meta.targetRoles.map((role) => (
              <span
                key={role}
                className="inline-flex items-center gap-1 rounded-full bg-[rgb(var(--nc-surface-container-high))] pl-2.5 pr-1.5 py-1 text-xs"
              >
                {role}
                <button
                  type="button"
                  onClick={() => onChange({ targetRoles: meta.targetRoles.filter((r) => r !== role) })}
                  className="inline-flex h-4 w-4 items-center justify-center rounded-full text-[rgb(var(--nc-on-surface-variant))] hover:text-red-500"
                  aria-label={`Remove ${role}`}
                >
                  ×
                </button>
              </span>
            ))}
          </div>
          <Input
            value={roleDraft}
            onChange={(e) => setRoleDraft(e.target.value)}
            placeholder="e.g., Staff Frontend Engineer — press Enter"
            onKeyDown={(e) => {
              if (e.key !== 'Enter') return;
              e.preventDefault();
              const val = roleDraft.trim();
              if (!val || meta.targetRoles.includes(val)) return;
              onChange({ targetRoles: [...meta.targetRoles, val] });
              setRoleDraft('');
            }}
          />
        </div>

        <div>
          <span className="mb-1.5 block text-sm font-medium text-text-primary">Tech stack</span>
          <div className="mb-2 flex flex-wrap gap-1.5">
            {meta.techStack.map((tech) => (
              <span
                key={tech}
                className="inline-flex items-center gap-1 rounded-full bg-[rgb(var(--nc-surface-container-high))] pl-2.5 pr-1.5 py-1 text-xs"
              >
                {tech}
                <button
                  type="button"
                  onClick={() => onChange({ techStack: meta.techStack.filter((t) => t !== tech) })}
                  className="inline-flex h-4 w-4 items-center justify-center rounded-full text-[rgb(var(--nc-on-surface-variant))] hover:text-red-500"
                  aria-label={`Remove ${tech}`}
                >
                  ×
                </button>
              </span>
            ))}
          </div>
          <Input
            value={techDraft}
            onChange={(e) => setTechDraft(e.target.value)}
            placeholder="e.g., React, Node.js, AWS — press Enter"
            onKeyDown={(e) => {
              if (e.key !== 'Enter') return;
              e.preventDefault();
              const val = techDraft.trim();
              if (!val || meta.techStack.includes(val)) return;
              onChange({ techStack: [...meta.techStack, val] });
              setTechDraft('');
            }}
          />
        </div>
      </div>
    </div>
  );
}, shallowEqualSkipFunctions);
