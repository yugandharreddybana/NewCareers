import { useCallback, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AppLoader } from '@/components/ui/AppLoader';
import { profileApi } from '../../../services/api';
import type { ImportedProfile, ImportStartResponse } from '../../../types/profileData';
import { formatDateRange } from '../../../types/profileData';
import { SectionHeader } from '../accountSettingsShared';
import toast from 'react-hot-toast';

const ACCEPT =
  '.pdf,.docx,.md,.txt,application/pdf,text/markdown,text/plain,application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const MAX_BYTES = 10 * 1024 * 1024;

function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

function fileKind(name: string): string {
  const ext = name.split('.').pop()?.toUpperCase();
  return ext || 'FILE';
}

function Check({ children }: { children: React.ReactNode }) {
  return (
    <span className="ml-2 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-normal text-amber-800">
      check<span className="sr-only">: {children}</span>
    </span>
  );
}

function Entry({
  title,
  meta,
  unverified,
  children,
}: {
  title: string;
  meta: string;
  unverified?: string[];
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5 text-sm">
      <p className="font-medium">
        {title}
        {unverified && unverified.length > 0 && (
          <>
            {' '}
            <Check>{unverified.map((w) => `“${w}”`).join(' and ')} not in the file</Check>
          </>
        )}
      </p>
      {meta ? <p className="mt-0.5 text-xs text-[rgb(var(--nc-on-surface-variant))] tabular-nums">{meta}</p> : null}
      {children}
    </div>
  );
}

function Preview({ profile }: { profile: ImportedProfile }) {
  const basics = useMemo(() => {
    const order = [
      'name',
      'headline',
      'email',
      'phoneCountryCode',
      'phoneNumber',
      'city',
      'country',
      'linkedin',
      'website',
      'github',
      'summary',
    ] as const;
    return order.flatMap((k) => {
      const v = profile.basics?.[k];
      return v ? ([[k, v]] as const) : [];
    });
  }, [profile.basics]);

  return (
    <div className="space-y-6">
      {profile.leftOut?.length ? (
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-100">
          <p className="font-medium">The AI gave these, but the file doesn't say them, so they aren't kept:</p>
          <ul className="mt-2 list-disc pl-5">
            {profile.leftOut.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {basics.length > 0 && (
        <section>
          <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-[rgb(var(--nc-on-surface-variant))]">
            BASICS
          </h3>
          <dl className="space-y-2">
            {basics.map(([k, v]) => (
              <div key={k}>
                <dt className="text-xs text-[rgb(var(--nc-on-surface-variant))]">{k === 'website' ? 'portfolio' : k}</dt>
                <dd className="whitespace-pre-wrap text-sm text-[rgb(var(--nc-on-surface))]">{v}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      {profile.skills.length > 0 && (
        <section className="space-y-3">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-[rgb(var(--nc-on-surface-variant))]">
            SKILLS
          </h3>
          <ul className="flex flex-wrap gap-2 text-sm">
            {profile.skills.map((s) => (
              <li key={s.name} className="rounded-full border border-[rgb(var(--nc-outline-variant))] bg-[rgb(var(--nc-surface-container-lowest))] px-3 py-1">
                {s.name}
                {!s.found && (
                  <>
                    {' '}
                    <Check>not in the file</Check>
                  </>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {profile.experience.length > 0 && (
        <section className="space-y-3">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-[rgb(var(--nc-on-surface-variant))]">
            EXPERIENCE
          </h3>
          {profile.experience.map((e, i) => (
            <Entry
              key={i}
              title={`${e.role || 'Role'}${e.company ? ` · ${e.company}` : ''}${e.volunteering ? ' (Volunteering)' : ''}`}
              meta={formatDateRange(e) + (e.location ? ` · ${e.location}` : '')}
              unverified={e.unverified}
            >
              {e.descriptor ? <p className="mt-1 text-sm italic">{e.descriptor}</p> : null}
              {e.bullets ? (
                <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
                  {e.bullets.split('\n').map((line, li) => (
                    <li key={li}>{line}</li>
                  ))}
                </ul>
              ) : null}
            </Entry>
          ))}
        </section>
      )}

      {profile.projects.length > 0 && (
        <section className="space-y-3">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-[rgb(var(--nc-on-surface-variant))]">
            PROJECTS
          </h3>
          {profile.projects.map((p, i) => (
            <Entry key={i} title={p.name} meta={p.link || formatDateRange(p)} unverified={p.unverified}>
              {p.bullets ? (
                <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
                  {p.bullets.split('\n').map((line, li) => (
                    <li key={li}>{line}</li>
                  ))}
                </ul>
              ) : null}
            </Entry>
          ))}
        </section>
      )}

      {profile.education.length > 0 && (
        <section className="space-y-3">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-[rgb(var(--nc-on-surface-variant))]">
            EDUCATION
          </h3>
          {profile.education.map((e, i) => (
            <Entry
              key={i}
              title={`${e.degree || 'Degree'}${e.school ? ` · ${e.school}` : ''}`}
              meta={formatDateRange(e)}
              unverified={e.unverified}
            >
              {e.notes ? <p className="mt-1 text-sm">{e.notes}</p> : null}
            </Entry>
          ))}
        </section>
      )}

      {profile.certifications.length > 0 && (
        <section className="space-y-3">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-[rgb(var(--nc-on-surface-variant))]">
            CERTIFICATIONS
          </h3>
          {profile.certifications.map((c, i) => (
            <Entry
              key={i}
              title={c.name}
              meta={[c.issuer, c.year, c.credentialId, c.link].filter(Boolean).join(' · ')}
              unverified={c.unverified}
            />
          ))}
        </section>
      )}

      {profile.languages.length > 0 && (
        <section className="space-y-3">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-[rgb(var(--nc-on-surface-variant))]">
            LANGUAGES
          </h3>
          <ul className="flex flex-col gap-1 text-sm">
            {profile.languages.map((l) => (
              <li key={l.name}>
                {l.name}: {l.level}
              </li>
            ))}
          </ul>
        </section>
      )}

      {profile.publications.length > 0 && (
        <section className="space-y-3">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-[rgb(var(--nc-on-surface-variant))]">
            PUBLICATIONS
          </h3>
          {profile.publications.map((p, i) => (
            <Entry key={i} title={p.citation} meta={p.link} unverified={p.unverified} />
          ))}
        </section>
      )}

      {profile.references.length > 0 && (
        <section className="space-y-3">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-[rgb(var(--nc-on-surface-variant))]">
            REFERENCES
          </h3>
          {profile.references.map((r, i) => (
            <Entry
              key={i}
              title={r.name}
              meta={[r.relation, r.company, r.email, r.phone].filter(Boolean).join(' · ')}
              unverified={r.unverified}
            />
          ))}
        </section>
      )}
    </div>
  );
}

export default function ProfileImportPage() {
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [applying, setApplying] = useState(false);
  const uploadingRef = useRef(false);
  const applyingRef = useRef(false);
  const [result, setResult] = useState<ImportStartResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmReplace, setConfirmReplace] = useState(false);

  const phase = !result ? 'choose' : 'preview';

  const acceptFile = useCallback((candidate: File | null) => {
    if (!candidate) {
      setFile(null);
      return;
    }
    if (candidate.size > MAX_BYTES) {
      setError(`File too large. Maximum size is ${MAX_BYTES / (1024 * 1024)} MB.`);
      setFile(null);
      return;
    }
    setError(null);
    setFile(candidate);
  }, []);

  async function read() {
    if (uploadingRef.current) return;
    if (!file) {
      setError('Choose your resume file first.');
      return;
    }
    uploadingRef.current = true;
    setUploading(true);
    setError(null);
    try {
      const res = await profileApi.importEditorCv(file);
      setResult(res);
    } catch (e: unknown) {
      const err = e as {
        normalizedMessage?: string;
        message?: string;
        response?: { data?: { error?: string; message?: string } };
      };
      setError(
        err.response?.data?.error ||
          err.response?.data?.message ||
          err.normalizedMessage ||
          err.message ||
          'Could not read resume',
      );
    } finally {
      uploadingRef.current = false;
      setUploading(false);
    }
  }

  async function apply(mode: 'merge' | 'replace') {
    if (!result || applyingRef.current) return;
    applyingRef.current = true;
    setApplying(true);
    setError(null);
    try {
      await profileApi.applyImport(result.jobId, {
        mode,
        ...(result.profile.levels?.from ? { levelsFrom: result.profile.levels.from } : {}),
        ...(result.profile.levels?.to ? { levelsTo: result.profile.levels.to } : {}),
      });
      navigate('/account/profile?section=basics');
    } catch (e: unknown) {
      const err = e as {
        normalizedMessage?: string;
        message?: string;
        response?: { data?: { error?: string; message?: string } };
      };
      setError(
        err.response?.data?.error ||
          err.response?.data?.message ||
          err.normalizedMessage ||
          err.message ||
          'Could not apply import',
      );
    } finally {
      applyingRef.current = false;
      setApplying(false);
      setConfirmReplace(false);
    }
  }

  return (
    <div className="profile-import mx-auto w-full max-w-3xl px-1 pb-24 pt-2">
      <Link
        to="/account/profile"
        className="inline-flex items-center gap-1 text-sm font-medium text-[rgb(var(--nc-primary))] hover:underline"
      >
        <span className="material-symbols-outlined text-base" aria-hidden="true">
          arrow_back
        </span>
        Back to your profile
      </Link>

      {error ? (
        <p
          role="alert"
          className="mt-4 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200"
        >
          {error}
        </p>
      ) : null}

      {phase === 'choose' && (
        <section className="glass-panel profile-import-card mt-6 rounded p-gutter">
          <SectionHeader
            icon="description"
            title="Import from resume"
            description="Drop in a CV and we pull basics, experience, education, and skills into your profile for review."
          />

          <div
            className={`profile-import-zone${dragOver ? ' profile-import-zone--active' : ''}${file ? ' profile-import-zone--ready' : ''}${uploading ? ' profile-import-zone--busy' : ''}`}
            role="button"
            tabIndex={uploading ? -1 : 0}
            aria-disabled={uploading || undefined}
            aria-label={file ? `Selected file ${file.name}. Press Enter to choose a different file.` : 'Choose or drop a resume file'}
            onKeyDown={(e) => {
              if (uploading) return;
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                inputRef.current?.click();
              }
            }}
            onClick={() => {
              if (!uploading) inputRef.current?.click();
            }}
            onDragOver={(e) => {
              if (uploading) return;
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              if (uploading) return;
              e.preventDefault();
              setDragOver(false);
              acceptFile(e.dataTransfer.files?.[0] ?? null);
            }}
          >
            <input
              ref={inputRef}
              id="profile-import-file"
              type="file"
              accept={ACCEPT}
              disabled={uploading}
              className="sr-only"
              onChange={(e) => {
                acceptFile(e.target.files?.[0] ?? null);
                e.target.value = '';
              }}
            />

            {file ? (
              <div className="profile-import-zone__selected">
                <span className="profile-import-zone__badge" aria-hidden="true">
                  {fileKind(file.name)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="profile-import-zone__filename">{file.name}</p>
                  <p className="profile-import-zone__meta">{formatBytes(file.size)} · ready to read</p>
                </div>
                <button
                  type="button"
                  className="profile-import-zone__clear"
                  disabled={uploading}
                  onClick={(e) => {
                    e.stopPropagation();
                    acceptFile(null);
                  }}
                >
                  Clear
                </button>
              </div>
            ) : (
              <div className="profile-import-zone__empty">
                <span className="material-symbols-outlined profile-import-zone__icon" aria-hidden="true">
                  upload_file
                </span>
                <p className="profile-import-zone__lead">
                  <span className="text-[rgb(var(--nc-primary))] font-semibold">Click to upload</span>
                  {' '}or drag and drop
                </p>
                <p className="profile-import-zone__hint">PDF, DOCX, Markdown, or TXT · up to 10 MB</p>
              </div>
            )}
            <div className="profile-import-zone__pattern" aria-hidden="true" />
          </div>

          <ol className="profile-import-steps" aria-label="How import works">
            <li>
              <span className="profile-import-steps__n">1</span>
              We read the file
            </li>
            <li>
              <span className="profile-import-steps__n">2</span>
              You review what we found
            </li>
            <li>
              <span className="profile-import-steps__n">3</span>
              Merge or replace your profile
            </li>
          </ol>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={!file || uploading}
              onClick={() => void read()}
              className="inline-flex min-h-11 items-center justify-center rounded-lg bg-[rgb(var(--nc-primary))] px-5 py-2.5 text-sm font-semibold text-[rgb(var(--nc-on-primary))] transition-opacity disabled:opacity-50"
            >
              {uploading ? <AppLoader layout="inline" size="sm" label="Reading…" /> : 'Read my resume →'}
            </button>
            {!file ? (
              <p className="text-sm text-[rgb(var(--nc-on-surface-variant))]">Choose a file to continue.</p>
            ) : null}
          </div>
        </section>
      )}

      {phase === 'preview' && result && (
        <div className="mt-6 space-y-6">
          <div className="glass-panel rounded p-gutter">
            <SectionHeader
              icon="fact_check"
              title="Review extracted profile"
              description="Check the details below, then merge into what you already have or replace the profile outright."
            />
            <Preview profile={result.profile} />
          </div>
          <div className="rounded-xl border border-[rgb(var(--nc-outline-variant))] bg-[rgb(var(--nc-surface-container-low))] p-4 text-sm text-[rgb(var(--nc-on-surface-variant))]">
            Merge adds all this to your profile; where your profile already has the same detail, what the resume says
            wins. Replace clears your profile first.
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={applying}
              onClick={() => void apply('merge')}
              className="inline-flex min-h-11 items-center rounded-lg bg-[rgb(var(--nc-primary))] px-4 py-2 text-sm font-semibold text-[rgb(var(--nc-on-primary))] disabled:opacity-50"
            >
              {applying ? <AppLoader layout="inline" size="sm" label="Applying…" /> : 'Merge into my profile'}
            </button>
            <button
              type="button"
              disabled={applying}
              onClick={() => setConfirmReplace(true)}
              className="inline-flex min-h-11 items-center rounded-lg border border-[rgb(var(--nc-outline-variant))] px-4 py-2 text-sm font-medium"
            >
              Replace my profile…
            </button>
            <button
              type="button"
              onClick={async () => {
                if (result) {
                  try {
                    await profileApi.discardImport(result.jobId);
                    toast.success('Discard confirmed.');
                  } catch (e: unknown) {
                    const err = e as { normalizedMessage?: string; message?: string };
                    setError(err.normalizedMessage || err.message || 'Could not discard import.');
                  }
                }
                setResult(null);
                setFile(null);
              }}
              className="inline-flex min-h-11 items-center rounded-lg px-4 py-2 text-sm text-[rgb(var(--nc-on-surface-variant))] hover:text-[rgb(var(--nc-on-surface))]"
            >
              Choose another file
            </button>
          </div>
        </div>
      )}

      {confirmReplace ? (
        <div className="settings-confirm" role="dialog" aria-modal="true" aria-labelledby="replace-profile-title">
          <div className="settings-confirm__panel">
            <h3 id="replace-profile-title" className="text-lg font-semibold">
              Replace your profile?
            </h3>
            <p className="mt-2 text-sm text-[rgb(var(--nc-on-surface-variant))]">
              This clears basics, experience, education, projects, skills and related sections, then fills them from the
              resume.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" className="rounded-lg px-3 py-2 text-sm" onClick={() => setConfirmReplace(false)}>
                Cancel
              </button>
              <button
                type="button"
                disabled={applying}
                className="rounded-lg bg-red-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50"
                onClick={() => void apply('replace')}
              >
                Replace
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
