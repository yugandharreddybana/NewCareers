import { useRef, useState, type ReactNode } from 'react';
import { emptyEducationEntry, emptyWorkEntry, type SettingsFormState } from '@/lib/settingsProfileForm';
import { CvPreviewModal } from '@/components/account/CvPreviewModal';
import { AppLoader } from '@/components/ui/AppLoader';
import { AccountSettingsPageHeader } from './AccountSettingsPageHeader';
import { useAccountSettingsForm } from './useAccountSettingsForm';
import {
  BulletList,
  EXPERIENCE_OPTIONS,
  EducationEntryCard,
  PortfolioSettingsSection,
  ProfileLink,
  SettingsPreferencesSection,
  WorkEntryCard,
} from './accountSettingsShared';
import { formatEducationYearRange, formatWorkDateRange } from '@/lib/profileDisplayFormat';

type SectionId = 'identity' | 'experience' | 'education' | 'projects' | 'preferences';

function SectionFrame({
  title,
  description,
  editing,
  saving,
  onEdit,
  onSave,
  onCancel,
  children,
}: {
  title: string;
  description?: string;
  editing: boolean;
  saving: boolean;
  onEdit: () => void;
  onSave: () => void;
  onCancel: () => void;
  children: ReactNode;
}) {
  return (
    <section className="glass-panel rounded p-6">
      <div className="flex items-start justify-between gap-4 mb-4">
        <div className="min-w-0">
          <h2 className="text-base font-medium text-on-surface">{title}</h2>
          {description ? (
            <p className="mt-1 text-sm text-on-surface-variant">{description}</p>
          ) : null}
        </div>
        {editing ? (
          <div className="flex shrink-0 gap-2">
            <button type="button" className="settings-btn-outline" onClick={onCancel}>
              Cancel
            </button>
            <button type="button" className="settings-btn-primary" disabled={saving} onClick={onSave}>
              {saving ? <AppLoader layout="inline" size="sm" /> : 'Save'}
            </button>
          </div>
        ) : (
          <button type="button" className="settings-btn-outline shrink-0" onClick={onEdit}>
            Edit
          </button>
        )}
      </div>
      {children}
    </section>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  if (!value.trim()) return null;
  return (
    <div>
      <p className="settings-snapshot-field__label">{label}</p>
      <p className="settings-snapshot-field__value">{value}</p>
    </div>
  );
}

export default function AccountProfilePage() {
  const cvInputRef = useRef<HTMLInputElement>(null);
  const [editing, setEditing] = useState<SectionId | null>(null);
  const [baseline, setBaseline] = useState<SettingsFormState | null>(null);
  const [cvPreviewOpen, setCvPreviewOpen] = useState(false);
  const [pendingFile, setPendingFile] = useState<File | null>(null);

  const {
    user,
    form,
    patch,
    profileLoading,
    profileLoadFailed,
    saving,
    cvUploading,
    filtersMutation,
    handleSave,
    restoreForm,
    handleCvUpload,
    handleCvDownload,
    updateWork,
    updateEducation,
    portfolioBusy,
    addPortfolioItem,
    updatePortfolioItem,
    removePortfolioItem,
  } = useAccountSettingsForm();

  const busy = saving || filtersMutation.isPending;
  const experienceLabel =
    EXPERIENCE_OPTIONS.find(opt => opt.value === form.experienceYears)?.label ?? form.experienceYears;

  const beginEdit = (id: SectionId) => {
    const clean = editing && baseline ? baseline : form;
    if (editing && baseline) restoreForm(baseline);
    setBaseline(structuredClone(clean));
    setEditing(id);
  };

  const cancelEdit = () => {
    if (baseline) restoreForm(baseline);
    setEditing(null);
    setBaseline(null);
  };

  const saveSection = async () => {
    const ok = await handleSave();
    if (ok) {
      setEditing(null);
      setBaseline(null);
    }
  };

  const confirmCv = async (applyProfile: boolean) => {
    const file = pendingFile;
    setPendingFile(null);
    if (!file) return;
    const ok = await handleCvUpload(file, applyProfile);
    if (ok) {
      setEditing(null);
      setBaseline(null);
    }
  };

  const workRows = form.workExperience.filter(w => w.jobTitle.trim() || w.companyName.trim());
  const eduRows = form.education.filter(e => e.schoolName.trim() || e.degree.trim() || (e.degreeTitle ?? '').trim());

  if (profileLoading) {
    return (
      <main className="flex flex-col gap-6 min-w-0 pb-8">
        <AccountSettingsPageHeader
          title="Profile"
          subtitle="Your CV, experience, and job preferences."
        />
        <AppLoader layout="block" />
      </main>
    );
  }

  return (
    <main className="flex flex-col gap-6 min-w-0 pb-8">
      <AccountSettingsPageHeader
        title="Profile"
        subtitle="Your CV, experience, and job preferences."
      />

      {profileLoadFailed ? (
        <p className="settings-banner" role="status">
          We couldn&apos;t fetch your profile data. Fields below may be empty until you save.
        </p>
      ) : null}

      <SectionFrame
        title="Identity"
        description="Name, headline, location, and public links."
        editing={editing === 'identity'}
        saving={busy}
        onEdit={() => beginEdit('identity')}
        onSave={() => void saveSection()}
        onCancel={cancelEdit}
      >
        {editing === 'identity' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="settings-field settings-field--outlined">
              <label className="settings-label" htmlFor="settings-name">Full name</label>
              <input id="settings-name" className="settings-input" value={form.name} onChange={e => patch({ name: e.target.value })} autoComplete="name" />
            </div>
            <div className="settings-field settings-field--outlined">
              <label className="settings-label" htmlFor="settings-email">Email</label>
              <input id="settings-email" className="settings-input" value={form.email} disabled readOnly />
            </div>
            <div className="settings-field settings-field--outlined sm:col-span-2">
              <label className="settings-label" htmlFor="settings-headline">Headline</label>
              <input id="settings-headline" className="settings-input" value={form.goalTitle} onChange={e => patch({ goalTitle: e.target.value })} placeholder="Senior software engineer" />
            </div>
            <div className="settings-field settings-field--outlined">
              <label className="settings-label" htmlFor="settings-location">Location</label>
              <input id="settings-location" className="settings-input" value={form.location} onChange={e => patch({ location: e.target.value })} placeholder="Dublin, Ireland" />
            </div>
            <div className="settings-field settings-field--outlined">
              <label className="settings-label" htmlFor="settings-goal-location">Preferred job location</label>
              <input id="settings-goal-location" className="settings-input" value={form.goalLocation} onChange={e => patch({ goalLocation: e.target.value })} />
            </div>
            <div className="settings-field settings-field--outlined">
              <label className="settings-label" htmlFor="settings-exp">Years of experience</label>
              <select id="settings-exp" className="settings-input" value={form.experienceYears} onChange={e => patch({ experienceYears: e.target.value })}>
                {EXPERIENCE_OPTIONS.map(opt => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            </div>
            <div className="settings-field settings-field--outlined">
              <label className="settings-label" htmlFor="settings-linkedin">LinkedIn</label>
              <input id="settings-linkedin" className="settings-input" value={form.linkedInUrl} onChange={e => patch({ linkedInUrl: e.target.value })} placeholder="https://linkedin.com/in/…" />
            </div>
            <div className="settings-field settings-field--outlined">
              <label className="settings-label" htmlFor="settings-github">GitHub</label>
              <input id="settings-github" className="settings-input" value={form.githubUrl} onChange={e => patch({ githubUrl: e.target.value })} placeholder="https://github.com/…" />
            </div>
            <div className="settings-field settings-field--outlined">
              <label className="settings-label" htmlFor="settings-website">Website</label>
              <input id="settings-website" className="settings-input" value={form.websiteUrl} onChange={e => patch({ websiteUrl: e.target.value })} placeholder="https://" />
            </div>
            {user?.username ? (
              <p className="sm:col-span-2 text-sm text-on-surface-variant">Username {user.username}</p>
            ) : null}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Name" value={form.name} />
            <Field label="Email" value={form.email} />
            <Field label="Headline" value={form.goalTitle} />
            <Field label="Experience" value={experienceLabel} />
            <Field label="Location" value={form.location} />
            <Field label="Preferred location" value={form.goalLocation} />
            <div className="sm:col-span-2 flex flex-wrap gap-4">
              <ProfileLink href={form.linkedInUrl} label="LinkedIn" />
              <ProfileLink href={form.githubUrl} label="GitHub" />
              <ProfileLink href={form.websiteUrl} label="Website" />
            </div>
          </div>
        )}
      </SectionFrame>

      <section className="glass-panel rounded p-6">
        <div className="flex items-start justify-between gap-4 mb-4">
          <div>
            <h2 className="text-base font-medium text-on-surface">CV</h2>
            <p className="mt-1 text-sm text-on-surface-variant">PDF or Word, up to 5 MB.</p>
          </div>
          {form.activeCvFileName ? (
            <span className="settings-cv-chip">{form.activeCvFileName}</span>
          ) : null}
        </div>
        <input
          ref={cvInputRef}
          type="file"
          accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          className="hidden"
          onChange={e => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) setPendingFile(file);
          }}
        />
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="settings-btn-primary"
            disabled={cvUploading}
            onClick={() => cvInputRef.current?.click()}
          >
            {cvUploading ? (
              <AppLoader layout="inline" size="sm" label="Parsing CV..." />
            ) : form.activeCvFileName ? 'Replace CV' : 'Upload CV'}
          </button>
          {form.activeCvFileName ? (
            <>
              <button type="button" className="settings-btn-outline" onClick={() => setCvPreviewOpen(true)}>
                View
              </button>
              <button type="button" className="settings-btn-outline" onClick={() => void handleCvDownload()}>
                Download
              </button>
            </>
          ) : (
            <p className="self-center text-sm text-on-surface-variant">No CV uploaded yet</p>
          )}
        </div>
      </section>

      <SectionFrame
        title="Experience"
        editing={editing === 'experience'}
        saving={busy}
        onEdit={() => beginEdit('experience')}
        onSave={() => void saveSection()}
        onCancel={cancelEdit}
      >
        {editing === 'experience' ? (
          <>
            <div className="space-y-4">
              {form.workExperience.map((entry, i) => (
                <WorkEntryCard
                  key={i}
                  entry={entry}
                  index={i}
                  onChange={updateWork}
                  canRemove={form.workExperience.length > 1}
                  onRemove={() => patch({ workExperience: form.workExperience.filter((_, j) => j !== i) })}
                />
              ))}
            </div>
            <button
              type="button"
              className="onboarding-btn-text-add mt-4"
              onClick={() => patch({ workExperience: [...form.workExperience, emptyWorkEntry()] })}
            >
              Add another role
            </button>
          </>
        ) : workRows.length === 0 ? (
          <p className="text-sm text-on-surface-variant">No roles yet</p>
        ) : (
          <ul className="settings-snapshot-list">
            {workRows.map((w, i) => {
              const meta = [formatWorkDateRange(w.startDate, w.endDate, w.current), w.location?.trim()].filter(Boolean).join(' · ');
              return (
                <li key={`${w.jobTitle}-${w.companyName}-${i}`}>
                  <span className="settings-snapshot-list__title">{w.jobTitle || 'Role'}</span>
                  <span className="settings-snapshot-list__sub">{w.companyName || 'Company'}</span>
                  {meta ? <span className="settings-snapshot-list__meta">{meta}</span> : null}
                  {w.description.trim() ? <BulletList text={w.description} /> : null}
                </li>
              );
            })}
          </ul>
        )}
      </SectionFrame>

      <SectionFrame
        title="Education"
        editing={editing === 'education'}
        saving={busy}
        onEdit={() => beginEdit('education')}
        onSave={() => void saveSection()}
        onCancel={cancelEdit}
      >
        {editing === 'education' ? (
          <>
            <div className="space-y-4">
              {form.education.map((entry, i) => (
                <EducationEntryCard
                  key={i}
                  entry={entry}
                  index={i}
                  onChange={updateEducation}
                  canRemove={form.education.length > 1}
                  onRemove={() => patch({ education: form.education.filter((_, j) => j !== i) })}
                />
              ))}
            </div>
            <button
              type="button"
              className="onboarding-btn-text-add mt-4"
              onClick={() => patch({ education: [...form.education, emptyEducationEntry()] })}
            >
              Add education
            </button>
          </>
        ) : eduRows.length === 0 ? (
          <p className="text-sm text-on-surface-variant">No education yet</p>
        ) : (
          <ul className="settings-snapshot-list">
            {eduRows.map((e, i) => {
              const meta = [e.fieldOfStudy.trim(), formatEducationYearRange(e.startYear, e.endYear, e.graduationYear), e.location?.trim()].filter(Boolean).join(' · ');
              return (
                <li key={`${e.schoolName}-${i}`}>
                  <span className="settings-snapshot-list__title">{e.degreeTitle?.trim() || e.degree.trim() || 'Degree'}</span>
                  <span className="settings-snapshot-list__sub">{e.schoolName}</span>
                  {meta ? <span className="settings-snapshot-list__meta">{meta}</span> : null}
                </li>
              );
            })}
          </ul>
        )}
      </SectionFrame>

      <SectionFrame
        title="Projects"
        editing={editing === 'projects'}
        saving={busy}
        onEdit={() => beginEdit('projects')}
        onSave={() => void saveSection()}
        onCancel={cancelEdit}
      >
        {editing === 'projects' ? (
          <PortfolioSettingsSection
            items={form.portfolioItems}
            busy={portfolioBusy}
            onAdd={addPortfolioItem}
            onUpdate={updatePortfolioItem}
            onRemove={removePortfolioItem}
          />
        ) : form.portfolioItems.length === 0 ? (
          <p className="text-sm text-on-surface-variant">No projects yet</p>
        ) : (
          <ul className="settings-snapshot-list">
            {form.portfolioItems.map(item => (
              <li key={item.id}>
                <span className="settings-snapshot-list__title">{item.title}</span>
                {item.location?.trim() ? <span className="settings-snapshot-list__meta">{item.location}</span> : null}
                {item.url?.trim() ? <ProfileLink href={item.url} label={item.url.trim()} /> : null}
                {item.description?.trim() ? <BulletList text={item.description} /> : null}
              </li>
            ))}
          </ul>
        )}
      </SectionFrame>

      <SectionFrame
        title="Preferences"
        description="Roles, stack, salary, and how you want to work."
        editing={editing === 'preferences'}
        saving={busy}
        onEdit={() => beginEdit('preferences')}
        onSave={() => void saveSection()}
        onCancel={cancelEdit}
      >
        {editing === 'preferences' ? (
          <SettingsPreferencesSection form={form} patch={patch} />
        ) : (
          <div className="flex flex-col gap-3 text-sm text-on-surface">
            {form.selectedRoles.length > 0 ? <p>Roles: {form.selectedRoles.join(', ')}</p> : null}
            {form.selectedTech.length > 0 ? <p>Tech: {form.selectedTech.join(', ')}</p> : null}
            <p>Work: {form.workTypes.join(', ') || 'Not set'}</p>
            <p>
              Setting:{' '}
              {[form.workSettings.remote && 'Remote', form.workSettings.onsite && 'On-site', form.workSettings.hybrid && 'Hybrid'].filter(Boolean).join(', ') || 'Not set'}
            </p>
            <p className="tabular-nums">
              Salary {form.salaryMinK}-{form.salaryMaxK}k {form.salaryCurrency}
            </p>
            <p>Availability {form.availability}</p>
            <p>{form.sponsorship ? 'Visa sponsorship required' : 'No visa sponsorship required'}</p>
          </div>
        )}
      </SectionFrame>

      <CvPreviewModal
        open={cvPreviewOpen}
        fileName={form.activeCvFileName}
        onClose={() => setCvPreviewOpen(false)}
        onDownload={() => void handleCvDownload()}
      />

      {pendingFile ? (
        <div className="settings-confirm" role="presentation">
          <div className="settings-confirm__panel" role="dialog" aria-modal="true" aria-labelledby="cv-apply-title">
            <h2 id="cv-apply-title" className="text-base font-medium text-on-surface">
              Update your profile from this CV?
            </h2>
            <p className="mt-2 text-sm text-on-surface-variant">
              Yes replaces your saved details with what we read from the file. No only replaces the CV.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" className="settings-btn-primary" disabled={cvUploading} onClick={() => void confirmCv(true)}>
                Update profile
              </button>
              <button type="button" className="settings-btn-outline" disabled={cvUploading} onClick={() => void confirmCv(false)}>
                Keep current details
              </button>
              <button type="button" className="settings-btn-outline" disabled={cvUploading} onClick={() => setPendingFile(null)}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </main>
  );
}
