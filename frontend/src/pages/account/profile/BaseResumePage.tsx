import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, FileDown, Upload } from 'lucide-react';
import toast from 'react-hot-toast';
import { AppLoader } from '@/components/ui/AppLoader';
import { normalizeUrl } from '../../../lib/normalizeUrl';
import { profileApi } from '../../../services/api';
import { formatDateRange, type ProfileEditorResponse } from '../../../types/profileData';
import { normalizeProfileData } from './profileDraft';

const DEFAULT_ORDER = [
  'summary',
  'skills',
  'experience',
  'projects',
  'education',
  'certifications',
  'publications',
  'languages',
  'volunteering',
  'references',
];

function splitBullets(raw: string): string[] {
  return raw
    .split(/\r?\n/)
    .map((line) => line.replace(/^[•\-*▪►]\s*/, '').trim())
    .filter(Boolean);
}

function SectionHeading({ children }: { children: ReactNode }) {
  return (
    <h2 className="resume-section pb-0.5 text-sm font-bold uppercase tracking-wide">{children}</h2>
  );
}

export default function BaseResumePage() {
  const [editor, setEditor] = useState<ProfileEditorResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    profileApi
      .getEditor()
      .then((res) => {
        setEditor({ ...res, data: normalizeProfileData(res.data) });
      })
      .catch(() => {
        setError('Could not load your base resume. Please try again.');
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) {
    return <AppLoader layout="block" label="Loading base resume…" className="p-6" />;
  }

  if (error || !editor) {
    return (
      <div className="mx-auto max-w-3xl p-6 space-y-3">
        <p className="text-sm text-[rgb(var(--nc-error))] dark:text-red-400">
          {error ?? 'Could not load your base resume.'}
        </p>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={load}
            className="rounded-lg border border-[rgb(var(--nc-outline-variant))] px-3 py-1.5 text-sm font-medium text-[rgb(var(--nc-primary))] hover:bg-[rgb(var(--nc-surface-container-high))]"
          >
            Retry
          </button>
          <Link to="/account/profile" className="text-sm font-medium text-[rgb(var(--nc-primary))] hover:underline">
            ← Back to Profile
          </Link>
        </div>
      </div>
    );
  }

  const data = editor.data;
  const b = data.basics;
  const paidExperience = data.experience.filter((e) => !e.volunteering);
  const volunteering = data.experience.filter((e) => e.volunteering);

  const isEmpty =
    !b.name.trim() &&
    !b.summary.trim() &&
    data.skills.length === 0 &&
    data.experience.length === 0 &&
    data.projects.length === 0 &&
    data.education.length === 0;

  if (isEmpty) {
    return (
      <div className="mx-auto max-w-3xl p-6">
        <div className="rounded-2xl border border-[rgb(var(--nc-outline-variant))] bg-[rgb(var(--nc-surface-container))] p-6 text-center space-y-4">
          <h1 className="text-xl font-semibold text-[rgb(var(--nc-on-surface))]">Your base resume is empty</h1>
          <p className="text-sm text-[rgb(var(--nc-on-surface-variant))]">
            Fill in your profile or import an existing resume to preview and print your base resume.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <Link
              to="/account/profile"
              className="inline-flex items-center rounded-lg bg-[rgb(var(--nc-primary))] px-4 py-2 text-sm font-medium text-[rgb(var(--nc-on-primary))]"
            >
              Edit Profile
            </Link>
            <Link
              to="/account/profile/import"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[rgb(var(--nc-outline-variant))] px-4 py-2 text-sm font-medium text-[rgb(var(--nc-on-surface))]"
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              Import from Resume
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const rawOrder = editor.sectionOrder?.length ? editor.sectionOrder : DEFAULT_ORDER;
  const customIds = data.customSections.map((c) => `custom:${c.id}`);
  const order = [
    ...rawOrder.filter((id) => id !== 'basics' && id !== 'target'),
    ...customIds.filter((id) => !rawOrder.includes(id)),
  ];

  const location = [b.city.trim(), b.country.trim()].filter(Boolean).join(', ');
  const phone = [b.phoneCountryCode.trim(), b.phoneNumber.trim()].filter(Boolean).join(' ');
  const links = [
    b.linkedin.trim() ? { label: 'LinkedIn', href: normalizeUrl(b.linkedin) } : null,
    b.github.trim() ? { label: 'GitHub', href: normalizeUrl(b.github) } : null,
    b.website.trim() ? { label: 'Portfolio', href: normalizeUrl(b.website) } : null,
  ].filter((x): x is { label: string; href: string } => x !== null);

  const [downloading, setDownloading] = useState(false);

  const handleDownloadPdf = async () => {
    if (downloading) return;
    setDownloading(true);
    try {
      await profileApi.downloadBaseResumePdf();
      toast.success('Resume PDF downloaded');
    } catch {
      toast.error('Could not download PDF. Please try again.');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="base-resume-page mx-auto w-full max-w-4xl pb-24 pt-2 print:max-w-none print:p-0">
      <style>{`
        @page {
          size: letter;
          margin: 0.5in;
        }
        @media print {
          body * { visibility: hidden; }
          .base-resume-sheet, .base-resume-sheet * { visibility: visible; }
          .base-resume-sheet {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            margin: 0 !important;
            padding: 0 !important;
            box-shadow: none !important;
            border: none !important;
            background: #ffffff !important;
            color: #374151 !important;
          }
        }
      `}</style>

      <div className="print-chrome mb-6 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link
          to="/account/profile"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[rgb(var(--nc-primary))] hover:underline"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Profile
        </Link>
        <button
          type="button"
          onClick={() => void handleDownloadPdf()}
          disabled={downloading}
          className="inline-flex items-center gap-2 rounded-lg bg-[rgb(var(--nc-primary))] px-4 py-2 text-sm font-medium text-[rgb(var(--nc-on-primary))] hover:bg-[rgb(var(--nc-primary-hover))] disabled:opacity-60"
        >
          <FileDown className="h-4 w-4" aria-hidden="true" />
          {downloading ? 'Preparing PDF…' : 'Download PDF'}
        </button>
      </div>

      <article
        className="base-resume-sheet rounded-2xl border p-6 sm:p-10 shadow-sm"
        style={{ fontFamily: '"Latin Modern Roman", "Computer Modern", "Times New Roman", Times, serif' }}
      >
        <header className="text-center pb-2">
          <h1 className="resume-name text-2xl sm:text-3xl font-bold uppercase tracking-wide">
            {b.name || 'Your Name'}
          </h1>
          <div className="resume-contact mt-1.5 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs sm:text-sm">
            {location ? <span>{location}</span> : null}
            {phone ? <span>{phone}</span> : null}
            {b.email.trim() ? (
              <a href={`mailto:${b.email.trim()}`} className="resume-link">
                {b.email.trim()}
              </a>
            ) : null}
          </div>
          {links.length > 0 ? (
            <div className="mt-1 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs sm:text-sm">
              {links.map((l) => (
                <a
                  key={l.label}
                  href={l.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="resume-link"
                >
                  {l.label}
                </a>
              ))}
            </div>
          ) : null}
        </header>

        <div className="mt-5 space-y-6">
          {order.map((sectionId) => {
            if (sectionId === 'summary' && b.summary.trim()) {
              return (
                <section key="summary">
                  <SectionHeading>Summary</SectionHeading>
                  <p className="resume-body mt-2 whitespace-pre-wrap text-sm leading-relaxed">
                    {b.summary.trim()}
                  </p>
                </section>
              );
            }

            if (sectionId === 'skills' && data.skills.length > 0) {
              return (
                <section key="skills">
                  <SectionHeading>Skills</SectionHeading>
                  <p className="resume-body mt-2 text-sm leading-relaxed">
                    {data.skills.map((s) => s.name).filter(Boolean).join(' · ')}
                  </p>
                </section>
              );
            }

            if (sectionId === 'experience' && paidExperience.length > 0) {
              return (
                <section key="experience" className="space-y-3">
                  <SectionHeading>Experience</SectionHeading>
                  {paidExperience.map((e) => {
                    const bullets = splitBullets(e.bullets);
                    return (
                      <div key={e.id} className="space-y-1">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <h3 className="resume-item-title text-sm">
                            {e.role || 'Role'}
                            {e.company ? ` — ${e.company}` : ''}
                          </h3>
                          <span className="resume-meta text-xs tabular-nums">
                            {[formatDateRange(e), e.location].filter(Boolean).join(' · ')}
                          </span>
                        </div>
                        {e.descriptor ? <p className="resume-meta text-xs italic">{e.descriptor}</p> : null}
                        {bullets.length > 0 ? (
                          <ul className="resume-body list-disc space-y-1 pl-5 text-sm">
                            {bullets.map((line, i) => (
                              <li key={i}>{line}</li>
                            ))}
                          </ul>
                        ) : null}
                      </div>
                    );
                  })}
                </section>
              );
            }

            if (sectionId === 'volunteering' && volunteering.length > 0) {
              return (
                <section key="volunteering" className="space-y-3">
                  <SectionHeading>Volunteering</SectionHeading>
                  {volunteering.map((e) => {
                    const bullets = splitBullets(e.bullets);
                    return (
                      <div key={e.id} className="space-y-1">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <h3 className="resume-item-title text-sm">
                            {e.role || 'Volunteer'}
                            {e.company ? ` — ${e.company}` : ''}
                          </h3>
                          <span className="resume-meta text-xs tabular-nums">
                            {[formatDateRange(e), e.location].filter(Boolean).join(' · ')}
                          </span>
                        </div>
                        {bullets.length > 0 ? (
                          <ul className="resume-body list-disc space-y-1 pl-5 text-sm">
                            {bullets.map((line, i) => (
                              <li key={i}>{line}</li>
                            ))}
                          </ul>
                        ) : null}
                      </div>
                    );
                  })}
                </section>
              );
            }

            if (sectionId === 'projects' && data.projects.length > 0) {
              return (
                <section key="projects" className="space-y-3">
                  <SectionHeading>Projects</SectionHeading>
                  {data.projects.map((p) => {
                    const bullets = splitBullets(p.bullets);
                    return (
                      <div key={p.id} className="space-y-1">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <h3 className="resume-item-title text-sm">{p.name}</h3>
                          {p.link.trim() ? (
                            <a
                              href={normalizeUrl(p.link)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="resume-link text-xs"
                            >
                              {p.link.trim()}
                            </a>
                          ) : null}
                        </div>
                        {bullets.length > 0 ? (
                          <ul className="resume-body list-disc space-y-1 pl-5 text-sm">
                            {bullets.map((line, i) => (
                              <li key={i}>{line}</li>
                            ))}
                          </ul>
                        ) : null}
                      </div>
                    );
                  })}
                </section>
              );
            }

            if (sectionId === 'education' && data.education.length > 0) {
              return (
                <section key="education" className="space-y-2.5">
                  <SectionHeading>Education</SectionHeading>
                  {data.education.map((e) => (
                    <div key={e.id} className="space-y-0.5">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <h3 className="resume-item-title text-sm">
                          {[e.degree, e.school].filter(Boolean).join(' — ')}
                        </h3>
                        <span className="resume-meta text-xs tabular-nums">{formatDateRange(e)}</span>
                      </div>
                      {e.notes.trim() ? <p className="resume-meta text-xs">{e.notes}</p> : null}
                    </div>
                  ))}
                </section>
              );
            }

            if (sectionId === 'certifications' && data.certifications.length > 0) {
              return (
                <section key="certifications" className="space-y-1.5">
                  <SectionHeading>Certifications</SectionHeading>
                  <ul className="resume-body space-y-1 text-sm">
                    {data.certifications.map((c) => (
                      <li key={c.id}>
                        <span className="resume-item-title font-semibold">{c.name}</span>
                        {[c.issuer, c.year ? String(c.year) : '', c.credentialId].filter(Boolean).length > 0
                          ? ` — ${[c.issuer, c.year ? String(c.year) : '', c.credentialId].filter(Boolean).join(' · ')}`
                          : ''}
                      </li>
                    ))}
                  </ul>
                </section>
              );
            }

            if (sectionId === 'languages' && data.languages.length > 0) {
              return (
                <section key="languages">
                  <SectionHeading>Languages</SectionHeading>
                  <p className="resume-body mt-2 text-sm">
                    {data.languages.map((l) => `${l.name} (${l.level})`).join(' · ')}
                  </p>
                </section>
              );
            }

            if (sectionId === 'publications' && data.publications.length > 0) {
              return (
                <section key="publications" className="space-y-1.5">
                  <SectionHeading>Publications</SectionHeading>
                  <ul className="resume-body list-disc space-y-1 pl-5 text-sm">
                    {data.publications.map((p) => (
                      <li key={p.id}>{p.citation}</li>
                    ))}
                  </ul>
                </section>
              );
            }

            if (sectionId === 'references' && data.references.length > 0) {
              return (
                <section key="references" className="space-y-1.5">
                  <SectionHeading>References</SectionHeading>
                  <ul className="resume-body space-y-1 text-sm">
                    {data.references.map((r) => (
                      <li key={r.id}>
                        {[r.name, r.relation, r.company, r.email, r.phone].filter(Boolean).join(' · ')}
                      </li>
                    ))}
                  </ul>
                </section>
              );
            }

            if (sectionId.startsWith('custom:')) {
              const custom = data.customSections.find((c) => `custom:${c.id}` === sectionId);
              if (!custom || custom.items.length === 0) return null;
              return (
                <section key={custom.id} className="space-y-2">
                  <SectionHeading>{custom.title}</SectionHeading>
                  {custom.items.map((item) => (
                    <div key={item.id} className="space-y-0.5">
                      <h3 className="resume-item-title text-sm">
                        {[item.title, item.subtitle].filter(Boolean).join(' — ')}
                      </h3>
                      {item.details ? <p className="resume-body text-sm">{item.details}</p> : null}
                    </div>
                  ))}
                </section>
              );
            }

            return null;
          })}
        </div>
      </article>
    </div>
  );
}
