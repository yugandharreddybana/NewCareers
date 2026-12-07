import type {
  Basics,
  CertificationItem,
  CustomSection,
  ProfileEditorResponse,
  ProfileData,
  EducationItem,
  ExperienceItem,
  FactItem,
  LanguageItem,
  ProjectItem,
  PublicationItem,
  ReferenceItem,
  SkillItem,
} from '../../../types/profileData';
import { useState } from 'react';
import { formatDateRange, newId } from '../../../types/profileData';
import { Field, MonthYearField, TextArea } from './MonthYearField';

function Card({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-[rgb(var(--nc-outline-variant))] bg-[rgb(var(--nc-surface-container-lowest))] p-4 sm:p-5">
      {children}
    </div>
  );
}

function AddButton({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="mt-3 inline-flex items-center rounded-lg border border-[rgb(var(--nc-outline-variant))] px-3 py-2 text-sm font-medium text-[rgb(var(--nc-on-surface))] hover:bg-[rgb(var(--nc-surface-container-high))]"
    >
      {children}
    </button>
  );
}

export function BasicsSection({
  basics,
  onChange,
}: {
  basics: Basics;
  onChange: (b: Basics) => void;
}) {
  const [basicErrors, setBasicErrors] = useState<Record<string, string>>({});
  const set = (k: keyof Basics, v: string | boolean) => {
    const strVal = typeof v === 'string' ? v : String(v);
    onChange({ ...basics, [k]: v });
    if (k === 'email' && strVal) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(strVal)) {
        setBasicErrors((prev) => ({ ...prev, email: 'Invalid email address' }));
      } else {
        setBasicErrors((prev) => { const { email: _, ...rest } = prev; return rest; });
      }
    }
    if (k === 'phone' && strVal) {
      if (!/^\+?[\d\s\-()]{7,}$/.test(strVal)) {
        setBasicErrors((prev) => ({ ...prev, phone: 'Invalid phone number' }));
      } else {
        setBasicErrors((prev) => { const { phone: _, ...rest } = prev; return rest; });
      }
    }
    if (k === 'website' && strVal) {
      if (!/^https?:\/\//.test(strVal)) {
        setBasicErrors((prev) => ({ ...prev, website: 'Website must start with http:// or https://' }));
      } else {
        setBasicErrors((prev) => { const { website: _, ...rest } = prev; return rest; });
      }
    }
    if (k === 'linkedin' && strVal) {
      if (!/^https?:\/\/(www\.)?linkedin\.com\//.test(strVal)) {
        setBasicErrors((prev) => ({ ...prev, linkedin: 'Must be a valid LinkedIn URL' }));
      } else {
        setBasicErrors((prev) => { const { linkedin: _, ...rest } = prev; return rest; });
      }
    }
    if (k === 'github' && strVal) {
      if (!/^https?:\/\/(www\.)?github\.com\//.test(strVal)) {
        setBasicErrors((prev) => ({ ...prev, github: 'Must be a valid GitHub URL' }));
      } else {
        setBasicErrors((prev) => { const { github: _, ...rest } = prev; return rest; });
      }
    }
  };
  return (
    <Card>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Full name" wide value={basics.name} onChange={(v) => set('name', v)} placeholder="John Doe" />
        <Field label="Email" value={basics.email} onChange={(v) => set('email', v)} type="email" />
        {basicErrors.email && <p className="mt-1 text-xs text-[rgb(var(--nc-on-error))] dark:text-[rgb(var(--nc-on-error-container))]">{basicErrors.email}</p>}
        <Field label="Phone (optional)" value={basics.phone} onChange={(v) => set('phone', v)} type="tel" />
        {basicErrors.phone && <p className="mt-1 text-xs text-[rgb(var(--nc-on-error))] dark:text-[rgb(var(--nc-on-error-container))]">{basicErrors.phone}</p>}
        <Field label="Date of birth (optional)" value={basics.dob} onChange={(v) => set('dob', v)} type="date" />
        <Field label="Website (optional)" value={basics.website} onChange={(v) => set('website', v)} />
        {basicErrors.website && <p className="mt-1 text-xs text-[rgb(var(--nc-on-error))] dark:text-[rgb(var(--nc-on-error-container))]">{basicErrors.website}</p>}
        <Field label="Street address (optional)" wide value={basics.address} onChange={(v) => set('address', v)} />
        <Field label="City" value={basics.city} onChange={(v) => set('city', v)} />
        <Field label="Country" value={basics.country} onChange={(v) => set('country', v)} />
        <Field label="LinkedIn (optional)" wide value={basics.linkedin} onChange={(v) => set('linkedin', v)} />
        {basicErrors.linkedin && <p className="mt-1 text-xs text-[rgb(var(--nc-on-error))] dark:text-[rgb(var(--nc-on-error-container))]">{basicErrors.linkedin}</p>}
        <Field label="GitHub (optional)" wide value={basics.github} onChange={(v) => set('github', v)} />
        {basicErrors.github && <p className="mt-1 text-xs text-[rgb(var(--nc-on-error))] dark:text-[rgb(var(--nc-on-error-container))]">{basicErrors.github}</p>}
      </div>
      <label className="mt-4 flex items-center gap-2 text-sm text-[rgb(var(--nc-on-surface))]">
        <input type="checkbox" checked={basics.showAge} onChange={(e) => set('showAge', e.target.checked)} />
        Show my age on resumes
      </label>
    </Card>
  );
}

export function SummarySection({ basics, onChange }: { basics: Basics; onChange: (b: Basics) => void }) {
  return (
    <Card>
      <div className="space-y-3">
        <Field
          label="Headline"
          value={basics.headline}
          onChange={(v) => onChange({ ...basics, headline: v })}
          placeholder="Full-stack engineer"
        />
        <TextArea
          label="Summary"
          value={basics.summary}
          onChange={(v) => onChange({ ...basics, summary: v })}
          rows={8}
          placeholder="A few lines about you…"
        />
      </div>
    </Card>
  );
}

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
  const updateOne = (id: string, patch: Partial<ExperienceItem>) => {
    onChange(items.map((e) => (e.id === id ? { ...e, ...patch } : e)));
  };
  const remove = (id: string) => {
    if (window.confirm('Remove this role? This cannot be undone.')) {
      onChange(items.filter((e) => e.id !== id));
    }
  };
  return (
    <div className="space-y-4">
      {filtered.map((e) => (
        <Card key={e.id}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Role" value={e.role} onChange={(v) => updateOne(e.id, { role: v })} />
            <Field label="Company" value={e.company} onChange={(v) => updateOne(e.id, { company: v })} />
            <Field label="Location" value={e.location} onChange={(v) => updateOne(e.id, { location: v })} />
            <Field label="Descriptor" value={e.descriptor} onChange={(v) => updateOne(e.id, { descriptor: v })} />
            <MonthYearField
              label="Start"
              year={e.startYear}
              month={e.startMonth}
              onChange={(y, m) => updateOne(e.id, { startYear: y, startMonth: m })}
            />
            <MonthYearField
              label="End"
              year={e.endYear}
              month={e.endMonth}
              disabled={e.current}
              onChange={(y, m) => updateOne(e.id, { endYear: y, endMonth: m })}
            />
          </div>
          <label className="mt-2 flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={e.current}
              onChange={(ev) => updateOne(e.id, { current: ev.target.checked, endYear: null, endMonth: null })}
            />
            Current role
          </label>
          <div className="mt-3">
            <TextArea
              label="Bullets (one per line)"
              value={e.bullets}
              onChange={(v) => updateOne(e.id, { bullets: v })}
            />
          </div>
          <p className="mt-1 text-xs text-[rgb(var(--nc-on-surface-variant))]">{formatDateRange(e)}</p>
          <button type="button" className="mt-2 text-sm text-red-600" onClick={() => remove(e.id)}>
            Remove
          </button>
        </Card>
      ))}
      <AddButton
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
      </AddButton>
    </div>
  );
}

export function ExperienceSection({
  items,
  onChange,
}: {
  items: ExperienceItem[];
  onChange: (items: ExperienceItem[]) => void;
}) {
  return <ExperienceEditor items={items} volunteering={false} onChange={onChange} />;
}

export function VolunteeringSection({
  items,
  onChange,
}: {
  items: ExperienceItem[];
  onChange: (items: ExperienceItem[]) => void;
}) {
  return <ExperienceEditor items={items} volunteering onChange={onChange} />;
}

export function ProjectsSection({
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
        <Card key={p.id}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Name" value={p.name} onChange={(v) => updateOne(p.id, { name: v })} />
            <Field label="Link" value={p.link} onChange={(v) => updateOne(p.id, { link: v })} />
          </div>
          <div className="mt-3">
            <TextArea label="Bullets" value={p.bullets} onChange={(v) => updateOne(p.id, { bullets: v })} />
          </div>
          <button type="button" className="mt-2 text-sm text-red-600" onClick={() => {
            if (window.confirm('Remove this item? This cannot be undone.')) {
              onChange(items.filter((x) => x.id !== p.id));
            }
          }}>
            Remove
          </button>
        </Card>
      ))}
      <AddButton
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
      </AddButton>
    </div>
  );
}

export function EducationSection({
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
        <Card key={e.id}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Degree" value={e.degree} onChange={(v) => updateOne(e.id, { degree: v })} />
            <Field label="School" value={e.school} onChange={(v) => updateOne(e.id, { school: v })} />
            <MonthYearField
              label="Start"
              year={e.startYear}
              month={e.startMonth}
              onChange={(y, m) => updateOne(e.id, { startYear: y, startMonth: m })}
            />
            <MonthYearField
              label="End"
              year={e.endYear}
              month={e.endMonth}
              onChange={(y, m) => updateOne(e.id, { endYear: y, endMonth: m })}
            />
          </div>
          <div className="mt-3">
            <TextArea label="Notes" value={e.notes} onChange={(v) => updateOne(e.id, { notes: v })} rows={3} />
          </div>
          <button type="button" className="mt-2 text-sm text-red-600" onClick={() => {
            if (window.confirm('Remove this education entry? This cannot be undone.')) {
              onChange(items.filter((x) => x.id !== e.id));
            }
          }}>
            Remove
          </button>
        </Card>
      ))}
      <AddButton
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
      </AddButton>
    </div>
  );
}

export function CertificationsSection({
  items,
  onChange,
}: {
  items: CertificationItem[];
  onChange: (items: CertificationItem[]) => void;
}) {
  const [expiryError, setExpiryError] = useState<Record<string, string>>({});
  const updateOne = (id: string, patch: Partial<CertificationItem>) =>
    onChange(items.map((e) => (e.id === id ? { ...e, ...patch } : e)));
  const validateExpiry = (id: string, year: number | null, month: number | null) => {
    const item = items.find((c) => c.id === id);
    if (!item) return;
    if (year !== null && item.year !== null && year < item.year) {
      setExpiryError((prev) => ({ ...prev, [id]: 'Expiry year cannot be before issue year' }));
    } else if (year === item.year && month !== null && item.month !== null && month < item.month) {
      setExpiryError((prev) => ({ ...prev, [id]: 'Expiry month cannot be before issue month' }));
    } else {
      setExpiryError((prev) => {
        const { [id]: _, ...rest } = prev;
        return rest;
      });
    }
  };
  return (
    <div className="space-y-4">
      {items.map((c) => (
        <Card key={c.id}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Name" value={c.name} onChange={(v) => updateOne(c.id, { name: v })} />
            <Field label="Issuer" value={c.issuer} onChange={(v) => updateOne(c.id, { issuer: v })} />
            <MonthYearField
              label="Issue date"
              year={c.year}
              month={c.month}
              onChange={(y, m) => {
                updateOne(c.id, { year: y, month: m });
                validateExpiry(c.id, y, m);
              }}
            />
            <MonthYearField
              label="Expiry date"
              year={c.expiryYear}
              month={c.expiryMonth}
              onChange={(y, m) => {
                updateOne(c.id, { expiryYear: y, expiryMonth: m });
                validateExpiry(c.id, y, m);
              }}
            />
            <Field label="Credential ID" value={c.credentialId} onChange={(v) => updateOne(c.id, { credentialId: v })} />
            <Field label="Link" value={c.link} onChange={(v) => updateOne(c.id, { link: v })} />
          </div>
          {expiryError[c.id] && (
            <p className="mt-1 text-xs text-[rgb(var(--nc-on-error))] dark:text-[rgb(var(--nc-on-error-container))]">
              {expiryError[c.id]}
            </p>
          )}
          <label className="mt-2 flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={c.onResumes}
              onChange={(e) => updateOne(c.id, { onResumes: e.target.checked })}
            />
            Show on resumes
          </label>
          <button type="button" className="mt-2 text-sm text-red-600" onClick={() => {
            if (window.confirm('Remove this certification? This cannot be undone.')) {
              onChange(items.filter((x) => x.id !== c.id));
            }
          }}>
            Remove
          </button>
        </Card>
      ))}
      <AddButton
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
      </AddButton>
    </div>
  );
}

export function PublicationsSection({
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
        <Card key={p.id}>
          <TextArea
            label="Citation"
            value={p.citation}
            onChange={(v) => onChange(items.map((x) => (x.id === p.id ? { ...x, citation: v } : x)))}
          />
          <div className="mt-2">
            <Field
              label="Link"
              value={p.link}
              onChange={(v) => onChange(items.map((x) => (x.id === p.id ? { ...x, link: v } : x)))}
            />
          </div>
          <label className="mt-2 flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={p.onResumes}
              onChange={(e) => updateOne(p.id, { onResumes: e.target.checked })}
            />
            Show on resumes
          </label>
          <button type="button" className="mt-2 text-sm text-red-600" onClick={() => {
            if (window.confirm('Remove this item? This cannot be undone.')) {
              onChange(items.filter((x) => x.id !== p.id));
            }
          }}>
            Remove
          </button>
        </Card>
      ))}
      <AddButton
        onClick={() => onChange([...items, { id: newId(), citation: '', link: '', onResumes: true }])}
      >
        + Add publication
      </AddButton>
    </div>
  );
}

export function ReferencesSection({
  items,
  onChange,
}: {
  items: ReferenceItem[];
  onChange: (items: ReferenceItem[]) => void;
}) {
  const [refErrors, setRefErrors] = useState<Record<string, string>>({});
  const updateOne = (id: string, patch: Partial<ReferenceItem>) =>
    onChange(items.map((e) => (e.id === id ? { ...e, ...patch } : e)));
  const validateRef = (id: string, email: string, phone: string) => {
    let error: string | null = null;
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      error = 'Invalid email address';
    }
    if (phone && !/^\+?[\d\s\-()]{7,}$/.test(phone)) {
      error = error ? error + '. ' : '';
      error += 'Invalid phone number';
    }
    setRefErrors((prev) => {
      if (!error) {
        const { [id]: _, ...rest } = prev;
        return rest;
      }
      return { ...prev, [id]: error };
    });
  };
  return (
    <div className="space-y-4">
      {items.map((r) => (
        <Card key={r.id}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Name" value={r.name} onChange={(v) => updateOne(r.id, { name: v })} />
            <Field label="Relation" value={r.relation} onChange={(v) => updateOne(r.id, { relation: v })} />
            <Field label="Company" value={r.company} onChange={(v) => updateOne(r.id, { company: v })} />
            <Field label="Email" value={r.email} onChange={(v) => { updateOne(r.id, { email: v }); validateRef(r.id, v, r.phone); }} />
            <Field label="Phone" value={r.phone} onChange={(v) => { updateOne(r.id, { phone: v }); validateRef(r.id, r.email, v); }} />
          </div>
          {refErrors[r.id] && (
            <p className="mt-1 text-xs text-[rgb(var(--nc-on-error))] dark:text-[rgb(var(--nc-on-error-container))]">
              {refErrors[r.id]}
            </p>
          )}
          <button type="button" className="mt-2 text-sm text-red-600" onClick={() => {
            if (window.confirm('Remove this reference? This cannot be undone.')) {
              onChange(items.filter((x) => x.id !== r.id));
            }
          }}>
            Remove
          </button>
        </Card>
      ))}
      <AddButton
        onClick={() =>
          onChange([...items, { id: newId(), name: '', relation: '', company: '', email: '', phone: '' }])
        }
      >
        + Add reference
      </AddButton>
    </div>
  );
}

export function SkillsSection({
  items,
  onChange,
}: {
  items: SkillItem[];
  onChange: (items: SkillItem[]) => void;
}) {
  const [editingSkillId, setEditingSkillId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState('');

  const updateOne = (id: string, patch: Partial<SkillItem>) =>
    onChange(items.map((e) => (e.id === id ? { ...e, ...patch } : e)));

  return (
    <Card>
      <div className="flex flex-wrap gap-2">
        {items.map((s) => (
          editingSkillId === s.id ? (
            <div key={s.id} className="flex items-center gap-1">
            <input
              className="nc-input px-2 py-1 text-sm"
              value={editValue}
              onChange={(e) => setEditValue(e.target.value)}
              onBlur={() => {
                if (editValue.trim()) {
                  updateOne(s.id, { name: editValue.trim() });
                }
                setEditingSkillId(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  (e.target as HTMLInputElement).blur();
                }
              }}
              autoFocus
            />
            <button
              type="button"
              onClick={() => setEditingSkillId(null)}
              className="text-xs text-[rgb(var(--nc-on-surface-variant))] hover:text-[rgb(var(--nc-primary))]"
              title="Cancel"
            >
              ×
            </button>
          </div>
        ) : (
          <button
            key={s.id}
            type="button"
            className="inline-flex items-center gap-1 rounded-full bg-[rgb(var(--nc-surface-container-high))] px-3 py-1 text-sm"
            onClick={() => {
              setEditValue(s.name);
              setEditingSkillId(s.id);
            }}
            title="Edit skill"
          >
            {s.name} <span aria-hidden>×</span>
          </button>
        )))}

        <input
          className="nc-input mt-3 w-full"
          placeholder="Type a skill and press Enter"
          onKeyDown={(e) => {
            if (e.key !== 'Enter') return;
            e.preventDefault();
            const value = (e.target as HTMLInputElement).value.trim();
            if (!value) return;
            if (items.some((s) => s.name.toLowerCase() === value.toLowerCase())) return;
            onChange([...items, { id: newId(), name: value, group: '' }]);
            (e.target as HTMLInputElement).value = '';
          }}
        />
      </div>
    </Card>
  );
}

export function LanguagesSection({
  items,
  onChange,
}: {
  items: LanguageItem[];
  onChange: (items: LanguageItem[]) => void;
}) {
  const levels = ['NATIVE', 'C2', 'C1', 'B2', 'B1', 'A2', 'A1'];
  return (
    <div className="space-y-3">
      {items.map((l) => (
        <Card key={l.id}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field
              label="Language"
              value={l.name}
              onChange={(v) => onChange(items.map((x) => (x.id === l.id ? { ...x, name: v } : x)))}
            />
            <label className="block text-sm">
              <span className="mb-1 block text-[rgb(var(--nc-on-surface-variant))]">Level</span>
              <select
                className="nc-input w-full"
                value={l.level}
                onChange={(e) => onChange(items.map((x) => (x.id === l.id ? { ...x, level: e.target.value } : x)))}
              >
                {levels.map((lv) => (
                  <option key={lv} value={lv}>
                    {lv}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <button type="button" className="mt-2 text-sm text-red-600" onClick={() => {
            if (window.confirm('Remove this language? This cannot be undone.')) {
              onChange(items.filter((x) => x.id !== l.id));
            }
          }}>
            Remove
          </button>
        </Card>
      ))}
      <AddButton onClick={() => onChange([...items, { id: newId(), name: '', level: 'B2' }])}>
        + Add language
      </AddButton>
    </div>
  );
}

export function FactsSection({
  items,
  onChange,
}: {
  items: FactItem[];
  onChange: (items: FactItem[]) => void;
}) {
  return (
    <div className="space-y-3">
      {items.map((f) => (
        <Card key={f.id}>
          <TextArea
            label="Fact"
            value={f.text}
            onChange={(v) => onChange(items.map((x) => (x.id === f.id ? { ...x, text: v } : x)))}
            rows={3}
          />
          <button type="button" className="mt-2 text-sm text-red-600" onClick={() => {
            if (window.confirm('Remove this fact? This cannot be undone.')) {
              onChange(items.filter((x) => x.id !== f.id));
            }
          }}>
            Remove
          </button>
        </Card>
      ))}
      <AddButton onClick={() => onChange([...items, { id: newId(), text: '' }])}>+ Add fact</AddButton>
    </div>
  );
}

export function CustomSectionEditor({
  section,
  onChange,
}: {
  section: CustomSection;
  onChange: (section: CustomSection) => void;
}) {
  return (
    <Card>
      <Field label="Section title" value={section.title} onChange={(v) => onChange({ ...section, title: v })} />
      <Field label="Format" value={section.format} onChange={(v) => onChange({ ...section, format: v })} />
      <Field label="Counts as" value={section.countsAs} onChange={(v) => onChange({ ...section, countsAs: v })} />
      <div className="mt-3 space-y-3">
        {section.items.map((item) => (
          <div key={item.id} className="rounded-lg border border-[rgb(var(--nc-outline-variant))] p-3">
            <Field
              label="Title"
              value={item.title}
              onChange={(v) =>
                onChange({
                  ...section,
                  items: section.items.map((x) => (x.id === item.id ? { ...x, title: v } : x)),
                })
              }
            />
            <Field
              label="Subtitle"
              value={item.subtitle}
              onChange={(v) =>
                onChange({
                  ...section,
                  items: section.items.map((x) => (x.id === item.id ? { ...x, subtitle: v } : x)),
                })
              }
            />
            <div className="mt-2">
              <TextArea
                label="Details"
                value={item.details}
                onChange={(v) =>
                  onChange({
                    ...section,
                    items: section.items.map((x) => (x.id === item.id ? { ...x, details: v } : x)),
                  })
                }
                rows={3}
              />
            </div>
          </div>
        ))}
      </div>
      <AddButton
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
      </AddButton>
    </Card>
  );
}

export function TargetSection({
  editor,
  onChange,
}: {
  editor: ProfileEditorResponse;
  onChange: (patch: Partial<ProfileEditorResponse>) => void;
}) {
  const [salaryError, setSalaryError] = useState<string | null>(null);

  const validateSalary = (min: number | null, max: number | null) => {
    if (min !== null && max !== null && min > max) {
      setSalaryError('Salary minimum cannot exceed maximum.');
      return false;
    }
    setSalaryError(null);
    return true;
  };

  return (
    <Card>
      {salaryError && (
        <p className="mb-2 text-xs text-[rgb(var(--nc-on-error))] dark:text-[rgb(var(--nc-on-error-container))]">
          {salaryError}
        </p>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm">
          <span className="mb-1 block text-[rgb(var(--nc-on-surface-variant))]">Level from</span>
          <select
            className="nc-input w-full"
            value={editor.levelsFrom ?? ''}
            onChange={(e) => onChange({ levelsFrom: e.target.value || null })}
          >
            <option value="">Choose…</option>
            {['intern', 'junior', 'mid', 'senior', 'lead'].map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm">
          <span className="mb-1 block text-[rgb(var(--nc-on-surface-variant))]">Level to</span>
          <select
            className="nc-input w-full"
            value={editor.levelsTo ?? ''}
            onChange={(e) => onChange({ levelsTo: e.target.value || null })}
          >
            <option value="">Choose…</option>
            {['intern', 'junior', 'mid', 'senior', 'lead'].map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>
        </label>
        <Field
          label="Preferred job location"
          value={editor.goalLocation ?? ''}
          onChange={(v) => onChange({ goalLocation: v })}
        />
        <Field
          label="Availability"
          value={editor.availability ?? ''}
          onChange={(v) => onChange({ availability: v })}
        />
        <Field
          label="Salary min"
          type="number"
          value={editor.salaryMin != null ? String(editor.salaryMin) : ''}
          onChange={(v) => {
            const parsed = v ? Number(v) : null;
            if (parsed !== null && !Number.isNaN(parsed)) {
              validateSalary(parsed, editor.salaryMax ?? null);
            }
            onChange({ salaryMin: parsed });
          }}
        />
        <Field
          label="Salary max"
          type="number"
          value={editor.salaryMax != null ? String(editor.salaryMax) : ''}
          onChange={(v) => {
            const parsed = v ? Number(v) : null;
            if (parsed !== null && !Number.isNaN(parsed)) {
              validateSalary(editor.salaryMin ?? null, parsed);
            }
            onChange({ salaryMax: parsed });
          }}
        />
        <Field
          label="Remote policy"
          value={editor.remotePolicy ?? ''}
          onChange={(v) => onChange({ remotePolicy: v })}
        />
        <Field
          label="Hybrid onsite days"
          type="number"
          value={editor.hybridOnsiteDays != null ? String(editor.hybridOnsiteDays) : ''}
          onChange={(v) => onChange({ hybridOnsiteDays: v })}
        />
      </div>
      <label className="mt-3 flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={editor.openToRemote === true}
          onChange={(e) => onChange({ openToRemote: e.target.checked })}
        />
        Open to remote
      </label>
      <label className="mt-2 flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={editor.sponsorshipRequired === true}
          onChange={(e) => onChange({ sponsorshipRequired: e.target.checked })}
        />
        Needs visa sponsorship
      </label>
      <div className="mt-4">
        <label className="block text-xs text-[rgb(var(--nc-on-surface-variant))] mb-1">Target roles</label>
        <div className="flex flex-wrap gap-1">
          {(editor.targetRoles ?? []).map((role) => (
            <span key={role} className="px-2 py-1 rounded bg-[rgb(var(--nc-surface-container-high))] text-xs">
              {role}
            </span>
          ))}
          <input
            className="nc-input mt-1 w-full text-xs"
            placeholder="Add a target role and press Enter"
            onKeyDown={(e) => {
              if (e.key !== 'Enter') return;
              e.preventDefault();
              const value = (e.target as HTMLInputElement).value.trim();
              if (!value) return;
              if ((editor.targetRoles ?? []).includes(value)) return;
              onChange({ targetRoles: [...(editor.targetRoles ?? []), value] });
              (e.target as HTMLInputElement).value = '';
            }}
          />
        </div>
        <label className="block text-xs text-[rgb(var(--nc-on-surface-variant))] mt-2">Tech stack</label>
        <div className="flex flex-wrap gap-1">
          {(editor.techStack ?? []).map((tech) => (
            <span key={tech} className="px-2 py-1 rounded bg-[rgb(var(--nc-surface-container-high))] text-xs">
              {tech}
            </span>
          ))}
          <input
            className="nc-input mt-1 w-full text-xs"
            placeholder="Add a tech skill and press Enter"
            onKeyDown={(e) => {
              if (e.key !== 'Enter') return;
              e.preventDefault();
              const value = (e.target as HTMLInputElement).value.trim();
              if (!value) return;
              if ((editor.techStack ?? []).includes(value)) return;
              onChange({ techStack: [...(editor.techStack ?? []), value] });
              (e.target as HTMLInputElement).value = '';
            }}
          />
        </div>
      </div>
    </Card>
  );
}

export function normalizeData(data: ProfileData | null | undefined): ProfileData {
  const d = data ?? ({} as ProfileData);
  return {
    basics: {
      name: d.basics?.name ?? '',
      headline: d.basics?.headline ?? '',
      email: d.basics?.email ?? '',
      phone: d.basics?.phone ?? '',
      dob: d.basics?.dob ?? '',
      website: d.basics?.website ?? '',
      address: d.basics?.address ?? '',
      city: d.basics?.city ?? '',
      country: d.basics?.country ?? '',
      linkedin: d.basics?.linkedin ?? '',
      github: d.basics?.github ?? '',
      summary: d.basics?.summary ?? '',
      showAge: !!d.basics?.showAge,
    },
    photo: d.photo ?? null,
    skills: d.skills ?? [],
    languages: d.languages ?? [],
    experience: d.experience ?? [],
    projects: d.projects ?? [],
    education: d.education ?? [],
    certifications: d.certifications ?? [],
    publications: d.publications ?? [],
    references: d.references ?? [],
    customSections: d.customSections ?? [],
    facts: d.facts ?? [],
  };
}
