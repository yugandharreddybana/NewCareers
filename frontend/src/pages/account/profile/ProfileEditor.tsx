import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { profileApi } from '../../../services/api';
import type { ProfileEditorResponse, ProfileData } from '../../../types/profileData';
import { emptyProfileData, newId, profileStrength } from '../../../types/profileData';
import { SectionNav, type NavEntry, type SectionStatus } from './SectionNav';
import { StrengthMeter } from './StrengthMeter';
import {
  BasicsSection,
  CertificationsSection,
  CustomSectionEditor,
  EducationSection,
  ExperienceSection,
  FactsSection,
  LanguagesSection,
  normalizeData,
  ProjectsSection,
  PublicationsSection,
  ReferencesSection,
  SkillsSection,
  SummarySection,
  TargetSection,
  VolunteeringSection,
} from './ProfileSections';
import { navSections, sectionFromParam, sectionHref } from './sections';
import { useAutosave } from './useAutosave';

function listed(count: number, one: string, many: string, optional: boolean): { status: SectionStatus; note: string } {
  if (count > 0) return { status: 'done', note: `${count} ${count === 1 ? one : many}` };
  return { status: optional ? 'empty' : 'warn', note: optional ? 'Optional · none yet' : 'None yet' };
}

export function ProfileEditor() {
  const [params] = useSearchParams();
  const section = sectionFromParam(params.get('section'));
  const [editor, setEditor] = useState<ProfileEditorResponse | null>(null);
  const [data, setData] = useState<ProfileData>(emptyProfileData());
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const skipAutosave = useRef(false);
  const editorRef = useRef<ProfileEditorResponse | null>(null);
  editorRef.current = editor;

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    profileApi
      .getEditor()
      .then((res) => {
        if (cancelled) return;
        skipAutosave.current = true;
        setEditor(res);
        editorRef.current = res;
        setData(normalizeData(res.data));
      })
      .catch((e: { normalizedMessage?: string; message?: string }) => {
        if (!cancelled) setError(e.normalizedMessage || e.message || 'Could not load profile');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const persist = useCallback(
    async (nextData: ProfileData, patch?: Partial<ProfileEditorResponse>) => {
      const currentEditor = editorRef.current;
      if (!currentEditor) return;
      setSaving(true);
      setError(null);
      try {
        const body = {
          data: nextData,
          sectionOrder: patch?.sectionOrder ?? currentEditor.sectionOrder,
          levelsFrom: patch?.levelsFrom !== undefined ? patch.levelsFrom : currentEditor.levelsFrom,
          levelsTo: patch?.levelsTo !== undefined ? patch.levelsTo : currentEditor.levelsTo,
          workplace: patch?.workplace !== undefined ? patch.workplace : currentEditor.workplace,
          targetRoles: patch?.targetRoles ?? currentEditor.targetRoles,
          techStack: patch?.techStack ?? currentEditor.techStack,
          workTypes: patch?.workTypes ?? currentEditor.workTypes,
          salaryMin: patch?.salaryMin !== undefined ? patch.salaryMin : currentEditor.salaryMin,
          salaryMax: patch?.salaryMax !== undefined ? patch.salaryMax : currentEditor.salaryMax,
          salaryCurrency: patch?.salaryCurrency ?? currentEditor.salaryCurrency,
          remotePolicy: patch?.remotePolicy ?? currentEditor.remotePolicy,
          hybridOnsiteDays:
            patch?.hybridOnsiteDays !== undefined ? patch.hybridOnsiteDays : currentEditor.hybridOnsiteDays,
          availability: patch?.availability !== undefined ? patch.availability : currentEditor.availability,
          sponsorshipRequired:
            patch?.sponsorshipRequired !== undefined
              ? patch.sponsorshipRequired
              : currentEditor.sponsorshipRequired,
          openToRemote: patch?.openToRemote ?? currentEditor.openToRemote,
          experienceLevel: patch?.experienceLevel ?? currentEditor.experienceLevel,
          jobDomain: patch?.jobDomain ?? currentEditor.jobDomain,
          goalLocation: patch?.goalLocation !== undefined ? patch.goalLocation : currentEditor.goalLocation,
        };
        const saved = await profileApi.saveEditor(body, currentEditor.version);
        skipAutosave.current = true;
        setEditor(saved);
        editorRef.current = saved;
        setData(normalizeData(saved.data));
        setSavedAt(new Date());
      } catch (e: unknown) {
        const err = e as { response?: { status?: number }; normalizedMessage?: string; message?: string };
        if (err.response?.status === 409) {
          skipAutosave.current = true;
          try {
            const reloaded = await profileApi.getEditor();
            setEditor(reloaded);
            editorRef.current = reloaded;
            setData(normalizeData(reloaded.data));
            setError('Profile was updated elsewhere. Your changes were not saved — please re-apply them.');
          } catch {
            setError('Profile was updated elsewhere. Please refresh and try again.');
            setSaving(false);
          }
          return;
        }
        const errMsg = err as { normalizedMessage?: string; message?: string };
        setError(errMsg.normalizedMessage || errMsg.message || 'Save failed');
        setSaving(false);
      }
    },
    [],
  );

  useAutosave(
    data,
    (value) => {
      if (skipAutosave.current) {
        skipAutosave.current = false;
        return;
      }
      void persist(value);
    },
    300,
    (err) => {
      const errorMsg = err as { normalizedMessage?: string; message?: string };
      setError(errorMsg.normalizedMessage || errorMsg.message || 'Autosave failed');
    },
  );

  const strength = useMemo(() => profileStrength(data), [data]);
  const nav = useMemo(
    () => navSections(data.customSections ?? [], editor?.sectionOrder),
    [data.customSections, editor?.sectionOrder],
  );
  const index = nav.findIndex((n) => n.id === section);
  const current = nav[index] ?? nav[0];
  const previous = index > 0 ? nav[index - 1] : null;
  const next = index >= 0 && index < nav.length - 1 ? nav[index + 1] : null;

  const entries: NavEntry[] = nav.map((entry) => {
    if (entry.id.startsWith('custom:')) {
      const custom = data.customSections.find((c) => `custom:${c.id}` === entry.id);
      return { ...entry, ...listed(custom?.items.length ?? 0, 'item', 'items', true) };
    }
    const basicsAsked = ['name', 'headline', 'email', 'city', 'country', 'summary'] as const;
    const basicsFilled = basicsAsked.filter((f) => (data.basics[f] ?? '').trim()).length;
    const paid = data.experience.filter((e) => !e.volunteering);
    const bare = paid.filter((e) => !e.bullets.trim()).length;
    const words = data.basics.summary.trim() ? data.basics.summary.trim().split(/\s+/).length : 0;
    const standing: Record<string, { status: SectionStatus; note: string }> = {
      basics: {
        status: basicsFilled === basicsAsked.length ? 'done' : 'warn',
        note: `${basicsFilled} of ${basicsAsked.length} filled in`,
      },
      summary:
        data.basics.headline.trim() && words > 0
          ? { status: 'done', note: `Written · ${words} words` }
          : { status: 'warn', note: !data.basics.headline.trim() ? 'No headline yet' : 'No summary yet' },
      experience:
        paid.length === 0
          ? { status: 'warn', note: 'No roles yet' }
          : { status: bare > 0 ? 'warn' : 'done', note: `${paid.length} role${paid.length === 1 ? '' : 's'}${bare ? ` · ${bare} without lines` : ''}` },
      volunteering: listed(data.experience.length - paid.length, 'role', 'roles', true),
      projects: listed(data.projects.length, 'project', 'projects', true),
      education: listed(data.education.length, 'entry', 'entries', false),
      certifications: listed(data.certifications.length, 'certification', 'certifications', true),
      publications: listed(data.publications.length, 'publication', 'publications', true),
      references: listed(data.references.length, 'reference', 'references', true),
      skills: listed(data.skills.length, 'skill', 'skills', false),
      languages: listed(data.languages.length, 'language', 'languages', true),
      facts: listed(data.facts.filter((f) => f.text.trim()).length, 'fact for the AI', 'facts for the AI', true),
      target: {
        status: editor?.levelsFrom && editor?.levelsTo ? 'done' : 'empty',
        note: editor?.levelsFrom && editor?.levelsTo ? `${editor.levelsFrom}–${editor.levelsTo}` : 'Optional · none yet',
      },
    };
    return {
      ...entry,
      ...(standing[entry.id] ?? { status: 'empty' as const, note: '' }),
    };
  });

  const updateData = (patch: Partial<ProfileData> | ((prev: ProfileData) => ProfileData)) => {
    setData((prev) => (typeof patch === 'function' ? patch(prev) : { ...prev, ...patch }));
  };

  if (loading) {
    return <p className="p-6 text-sm text-[rgb(var(--nc-on-surface-variant))]">Loading profile…</p>;
  }

  if (error && !editor) {
    return (
      <div className="p-6 space-y-3">
        <p className="text-sm text-error">{error}</p>
        <button
          type="button"
          className="text-sm text-primary underline"
          onClick={() => {
            setError(null);
            setLoading(true);
            profileApi
              .getEditor()
              .then((res) => {
                skipAutosave.current = true;
                setEditor(res);
                editorRef.current = res;
                setData(normalizeData(res.data));
              })
              .catch((e: { normalizedMessage?: string; message?: string }) => {
                setError(e.normalizedMessage || e.message || 'Could not load profile');
              })
              .finally(() => setLoading(false));
          }}
        >
          Retry
        </button>
      </div>
    );
  }

  const custom =
    typeof section === 'string' && section.startsWith('custom:')
      ? data.customSections.find((c) => `custom:${c.id}` === section)
      : undefined;

  return (
    <div className="profile-editor mx-auto w-full max-w-7xl px-1 pb-24 pt-2">
      <header className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[rgb(var(--nc-on-surface))]">Your profile</h1>
          <p className="mt-1 text-sm text-[rgb(var(--nc-on-surface-variant))]">
            Everything here feeds your resumes and cover letters. Fill in what you like. You can always come back to it.
            {saving ? ' Saving…' : savedAt ? ` Saved at ${savedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.` : ''}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/account/profile/import"
            className="inline-flex items-center rounded-lg border border-[rgb(var(--nc-outline-variant))] px-3 py-2 text-sm font-medium hover:bg-[rgb(var(--nc-surface-container-high))]"
          >
            Import from a resume
          </Link>
          <Link
            to="/account/resume"
            className="inline-flex items-center rounded-lg bg-[rgb(var(--nc-primary))] px-3 py-2 text-sm font-medium text-[rgb(var(--nc-on-primary))] hover:bg-[rgb(var(--nc-primary-hover))]"
          >
            See base resume →
          </Link>
        </div>
      </header>

      {error ? (
        <p className="mb-4 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200">
          {error}
        </p>
      ) : null}

      <div className="mb-6">
        <StrengthMeter percent={strength.percent} hint={strength.hint} />
      </div>

      {/* Master-detail: section list | active editor. Stack below lg. */}
      <div className="flex flex-col gap-8 lg:flex-row lg:items-start lg:gap-10 pb-8">
        <aside className="w-full shrink-0 lg:w-[280px] xl:w-[300px] lg:sticky lg:top-4 lg:self-start lg:max-h-[calc(100vh-5.5rem)] lg:overflow-y-auto">
          <div className="flex flex-col gap-4">
            <SectionNav entries={entries} current={section} />
            <p className="text-[11px] text-pretty text-[rgb(var(--nc-on-surface-variant))]">
              Drag to reorder. Resumes use this order unless one has its own.
            </p>
            <button
              type="button"
              className="w-full rounded-lg border border-dashed border-[rgb(var(--nc-outline-variant))] px-3 py-2 text-sm text-[rgb(var(--nc-on-surface-variant))] hover:bg-[rgb(var(--nc-surface-container-high))]"
              onClick={() => {
                const existingUntitled = data.customSections.filter(
                  (c) => c.title === 'Untitled section',
                ).length;
                const id = newId();
                updateData((prev) => ({
                  ...prev,
                  customSections: [
                    ...prev.customSections,
                    {
                      id,
                      title: existingUntitled > 0 ? `Untitled section ${existingUntitled + 1}` : 'Untitled section',
                      format: 'ENTRIES',
                      countsAs: 'EXTRA_ACTIVITIES',
                      items: [],
                    },
                  ],
                }));
                window.history.replaceState(null, '', sectionHref(`custom:${id}`));
              }}
            >
              + Add a section
            </button>
          </div>
        </aside>

        <div className="min-w-0 flex-1 flex flex-col gap-6">
          {current ? (
            <>
              <div className="flex flex-col gap-1.5">
                <h2 className="text-section font-serif">{current.title}</h2>
                <p className="text-sm text-pretty text-[rgb(var(--nc-on-surface-variant))]">
                  {current.optional && 'Optional. '}
                  {current.hint}
                </p>
              </div>

              {section === 'basics' && (
                <BasicsSection basics={data.basics} onChange={(basics) => updateData({ basics })} />
              )}
              {section === 'summary' && (
                <SummarySection basics={data.basics} onChange={(basics) => updateData({ basics })} />
              )}
              {section === 'experience' && (
                <ExperienceSection items={data.experience} onChange={(experience) => updateData({ experience })} />
              )}
              {section === 'volunteering' && (
                <VolunteeringSection items={data.experience} onChange={(experience) => updateData({ experience })} />
              )}
              {section === 'projects' && (
                <ProjectsSection items={data.projects} onChange={(projects) => updateData({ projects })} />
              )}
              {section === 'education' && (
                <EducationSection items={data.education} onChange={(education) => updateData({ education })} />
              )}
              {section === 'certifications' && (
                <CertificationsSection
                  items={data.certifications}
                  onChange={(certifications) => updateData({ certifications })}
                />
              )}
              {section === 'publications' && (
                <PublicationsSection
                  items={data.publications}
                  onChange={(publications) => updateData({ publications })}
                />
              )}
              {section === 'references' && (
                <ReferencesSection items={data.references} onChange={(references) => updateData({ references })} />
              )}
              {section === 'skills' && (
                <SkillsSection items={data.skills} onChange={(skills) => updateData({ skills })} />
              )}
              {section === 'languages' && (
                <LanguagesSection items={data.languages} onChange={(languages) => updateData({ languages })} />
              )}
              {section === 'facts' && <FactsSection items={data.facts} onChange={(facts) => updateData({ facts })} />}
              {section === 'target' && editor && (
                <TargetSection
                  editor={{ ...editor, data }}
                  onChange={(patch) => {
                    setEditor((prev) => (prev ? { ...prev, ...patch } : prev));
                    if (editorRef.current) {
                      editorRef.current = {
                        ...editorRef.current,
                        ...patch,
                        data: editorRef.current.data || data,
                      };
                    }
                    void persist(data, patch);
                  }}
                />
              )}
              {custom && (
                <CustomSectionEditor
                  section={custom}
                  onChange={(updated) =>
                    updateData({
                      customSections: data.customSections.map((c) => (c.id === updated.id ? updated : c)),
                    })
                  }
                />
              )}

              <div className="flex items-center justify-between gap-3 pt-2">
                {previous ? (
                  <Link to={sectionHref(previous.id)} className="text-sm font-medium text-[rgb(var(--nc-primary))]">
                    ← {previous.label}
                  </Link>
                ) : (
                  <span />
                )}
                {next ? (
                  <Link to={sectionHref(next.id)} className="inline-flex items-center rounded-lg border border-[rgb(var(--nc-outline-variant))] px-3 py-2 text-sm font-medium text-[rgb(var(--nc-on-surface))] hover:bg-[rgb(var(--nc-surface-container-high))]">
                    Next: {next.label} →
                  </Link>
                ) : (
                  <Link
                    to="/account/resume"
                    className="inline-flex items-center rounded-lg bg-[rgb(var(--nc-primary))] px-3 py-2 text-sm font-medium text-[rgb(var(--nc-on-primary))] hover:bg-[rgb(var(--nc-primary-hover))]"
                  >
                    Looks good. See my resume →
                  </Link>
                )}
              </div>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
