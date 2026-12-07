import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { profileApi } from '../../../services/api';
import type { ImportedProfile, ImportStartResponse } from '../../../types/profileData';
import { formatDateRange } from '../../../types/profileData';
import toast from 'react-hot-toast';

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
      'phone',
      'dob',
      'website',
      'address',
      'city',
      'country',
      'linkedin',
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
      <div>
        <h2 className="text-lg font-semibold text-[rgb(var(--nc-on-surface))]" tabIndex={-1}>
          Here's what your resume says
        </h2>
        <p className="mt-1 text-sm text-[rgb(var(--nc-on-surface-variant))]">
          {profile.experience.length} roles, {profile.projects.length} projects, {profile.education.length} degrees
          {profile.certifications.length ? `, ${profile.certifications.length} certifications` : ''}{' '}
          {profile.publications.length ? `, ${profile.publications.length} publications` : ''}{' '}
          {profile.references.length ? `, ${profile.references.length} references` : ''},{' '}
          {profile.skills.length} skills, {profile.languages.length} languages. Anything marked “check” isn't in the file word for word.
        </p>
      </div>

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
            Basics
          </h3>
          <dl className="space-y-2">
            {basics.map(([k, v]) => (
              <div key={k}>
                <dt className="text-xs text-[rgb(var(--nc-on-surface-variant))]">{k}</dt>
                <dd className="whitespace-pre-wrap text-sm text-[rgb(var(--nc-on-surface))]">{v}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      {profile.skills.length > 0 && (
        <section className="space-y-3">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-[rgb(var(--nc-on-surface-variant))]">
            Skills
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
            Experience
          </h3>
          {profile.experience.map((e, i) => (
            <Entry
              key={i}
              title={`${e.role || 'Role'}${e.company ? ` · ${e.company}` : ''}`}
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
            Projects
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
            Education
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
            Certifications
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
            Languages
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
            Publications
          </h3>
          {profile.publications.map((p, i) => (
            <Entry key={i} title={p.citation} meta={p.link} unverified={p.unverified} />
          ))}
        </section>
      )}

      {profile.references.length > 0 && (
        <section className="space-y-3">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-[rgb(var(--nc-on-surface-variant))]">
            References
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
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [applying, setApplying] = useState(false);
  const [result, setResult] = useState<ImportStartResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmReplace, setConfirmReplace] = useState(false);

  const phase = !result ? 'choose' : 'preview';

  async function read() {
    if (!file) {
      setError('Choose your resume file first.');
      return;
    }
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
      setUploading(false);
    }
  }

  async function apply(mode: 'merge' | 'replace') {
    if (!result) return;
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
      const err = e as { normalizedMessage?: string; message?: string };
      setError(err.normalizedMessage || err.message || 'Could not apply import');
    } finally {
      setApplying(false);
      setConfirmReplace(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-3xl px-1 pb-24 pt-2">
      <Link to="/account/profile" className="text-sm font-medium text-[rgb(var(--nc-primary))]">
        ← Back to your profile
      </Link>
      <h1 className="mt-4 text-2xl font-semibold text-[rgb(var(--nc-on-surface))]">Import from a resume</h1>
      <p className="mt-1 text-sm text-[rgb(var(--nc-on-surface-variant))]">
        Upload a PDF, Word (.docx) or Markdown file. Nothing goes into your profile until you merge or replace.
      </p>

      {error ? (
        <p className="mt-4 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>
      ) : null}

      {phase === 'choose' && (
        <div className="mt-6 rounded-xl border border-[rgb(var(--nc-outline-variant))] bg-[rgb(var(--nc-surface-container-lowest))] p-5">
          <label className="block text-sm font-medium text-[rgb(var(--nc-on-surface))]">
            Your resume
            <input
              type="file"
              accept=".pdf,.doc,.docx,.md,application/pdf,text/markdown"
              className="mt-2 block w-full text-sm"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                const maxSize = 10 * 1024 * 1024; // 10 MB
                if (f.size > maxSize) {
                  setError(`File too large. Maximum size is ${maxSize / (1024 * 1024)} MB.`);
                  setFile(null);
                  return;
                }
                setFile(e.target.files?.[0] ?? null);
              }}
            />
          </label>
          <button
            type="button"
            disabled={!file || uploading}
            onClick={() => void read()}
            className="mt-4 inline-flex rounded-lg bg-[rgb(var(--nc-primary))] px-4 py-2 text-sm font-semibold text-[rgb(var(--nc-on-primary))] disabled:opacity-50"
          >
            {uploading ? 'Reading…' : 'Read my resume →'}
          </button>
        </div>
      )}

      {phase === 'preview' && result && (
        <div className="mt-6 space-y-6">
          <Preview profile={result.profile} />
          <div className="rounded-xl border border-[rgb(var(--nc-outline-variant))] p-4 text-sm text-[rgb(var(--nc-on-surface-variant))]">
            Merge adds all this to your profile; where your profile already has the same detail, what the resume says
            wins. Replace clears your profile first.
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={applying}
              onClick={() => void apply('merge')}
              className="rounded-lg bg-[rgb(var(--nc-primary))] px-4 py-2 text-sm font-semibold text-[rgb(var(--nc-on-primary))] disabled:opacity-50"
            >
              Merge into my profile
            </button>
            <button
              type="button"
              disabled={applying}
              onClick={() => setConfirmReplace(true)}
              className="rounded-lg border border-[rgb(var(--nc-outline-variant))] px-4 py-2 text-sm font-medium"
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
              className="rounded-lg px-4 py-2 text-sm text-[rgb(var(--nc-on-surface-variant))]"
            >
              Choose another file
            </button>
          </div>
        </div>
      )}

      {confirmReplace ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-xl bg-[rgb(var(--nc-surface-container-lowest))] p-5 shadow-lg">
            <h3 className="text-lg font-semibold">Replace your profile?</h3>
            <p className="mt-2 text-sm text-[rgb(var(--nc-on-surface-variant))]">
              This clears basics, experience, education, projects, skills and related sections, then fills them from the resume.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" className="rounded-lg px-3 py-2 text-sm" onClick={() => setConfirmReplace(false)}>
                Cancel
              </button>
              <button
                type="button"
                className="rounded-lg bg-red-600 px-3 py-2 text-sm font-semibold text-white"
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
