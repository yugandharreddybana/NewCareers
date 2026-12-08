import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowUpRight, Loader2, Upload } from 'lucide-react';
import { AppLoader } from '@/components/ui/AppLoader';
import { profileApi } from '../../../services/api';
import { emptyProfileData, newId, profileStrength, type ProfileData } from '../../../types/profileData';
import {
  buildDraftFromResponse,
  buildNavEntries,
  isDraftDirty,
  prepareDataForSave,
  validateDraftForSave,
  type EditorMeta,
  type ProfileDraftState,
} from './profileDraft';
import {
  BasicsSection,
  CertificationsSection,
  CustomSectionEditor,
  EducationSection,
  ExperienceSection,
  LanguagesSection,
  ProjectsSection,
  PublicationsSection,
  ReferencesSection,
  SkillsSection,
  SummarySection,
  TargetSection,
  VolunteeringSection,
} from './ProfileSections';
import { SectionNav } from './SectionNav';
import { StrengthMeter } from './StrengthMeter';
import { sectionFromParam, sectionHref, type SectionId } from './sections';

function friendlyError(err: unknown, fallback: string): string {
  if (import.meta.env.DEV) {
    console.error('[ProfileEditor]', err);
  }
  const e = err as {
    response?: { status?: number; data?: { error?: string; message?: string } };
    normalizedMessage?: string;
    message?: string;
  };
  const status = e.response?.status;
  if (status === 409) {
    return 'Profile was updated elsewhere. Reload the latest profile or overwrite with your changes.';
  }
  if (status === 401) {
    return 'Session expired. Sign in again, then click Save to retry — your edits are still here.';
  }
  const msg = e.response?.data?.error || e.response?.data?.message || e.normalizedMessage || e.message || '';
  if (!msg || msg.startsWith('Request failed with status code')) {
    return fallback;
  }
  return msg;
}

export function ProfileEditor() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const section = sectionFromParam(params.get('section'));

  const [draft, setDraft] = useState<ProfileDraftState>(() => ({
    data: emptyProfileData(),
    meta: {
      sectionOrder: [],
      levelsFrom: null,
      levelsTo: null,
      targetRoles: [],
      techStack: [],
      workTypes: [],
      salaryMin: null,
      salaryMax: null,
      salaryCurrency: null,
      remotePolicy: null,
      hybridOnsiteDays: null,
      availability: null,
      sponsorshipRequired: null,
      openToRemote: null,
      experienceLevel: null,
      jobDomain: null,
      goalLocation: null,
    },
  }));
  const [baseline, setBaseline] = useState<ProfileDraftState | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveErrors, setSaveErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [saveFlash, setSaveFlash] = useState(false);

  const versionRef = useRef<number | undefined>(undefined);
  const draftRef = useRef(draft);
  draftRef.current = draft;

  const hydrateFromServer = useCallback((resetDraft: boolean) => {
    setLoadError(null);
    setLoading(true);
    return profileApi
      .getEditor()
      .then((res) => {
        const next = buildDraftFromResponse(res);
        versionRef.current = res.version ?? 0;
        setBaseline(next);
        if (resetDraft) {
          setDraft(next);
        }
      })
      .catch((e: unknown) => {
        setLoadError(friendlyError(e, 'Could not load your profile. Please try again.'));
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    void hydrateFromServer(true);
  }, [hydrateFromServer]);

  const dirty = useMemo(() => isDraftDirty(draft, baseline), [draft, baseline]);

  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (dirty) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty]);

  const strength = useMemo(() => profileStrength(draft.data), [draft.data]);
  const entries = useMemo(() => buildNavEntries(draft, baseline), [draft, baseline]);
  const index = entries.findIndex((n) => n.id === section);
  const current = entries[index] ?? entries[0];
  const previous = index > 0 ? entries[index - 1] : null;
  const next = index >= 0 && index < entries.length - 1 ? entries[index + 1] : null;

  const updateData = useCallback((patch: Partial<ProfileData> | ((prev: ProfileData) => ProfileData)) => {
    setDraft((prev) => ({
      ...prev,
      data: typeof patch === 'function' ? patch(prev.data) : { ...prev.data, ...patch },
    }));
  }, []);

  const updateMeta = useCallback((patch: Partial<EditorMeta>) => {
    setDraft((prev) => ({
      ...prev,
      meta: { ...prev.meta, ...patch },
    }));
  }, []);

  const onBasicsChange = useCallback((basics: ProfileData['basics']) => updateData({ basics }), [updateData]);
  const onExperienceChange = useCallback((experience: ProfileData['experience']) => updateData({ experience }), [updateData]);
  const onProjectsChange = useCallback((projects: ProfileData['projects']) => updateData({ projects }), [updateData]);
  const onEducationChange = useCallback((education: ProfileData['education']) => updateData({ education }), [updateData]);
  const onCertificationsChange = useCallback(
    (certifications: ProfileData['certifications']) => updateData({ certifications }),
    [updateData],
  );
  const onPublicationsChange = useCallback(
    (publications: ProfileData['publications']) => updateData({ publications }),
    [updateData],
  );
  const onReferencesChange = useCallback((references: ProfileData['references']) => updateData({ references }), [updateData]);
  const onSkillsChange = useCallback((skills: ProfileData['skills']) => updateData({ skills }), [updateData]);
  const onLanguagesChange = useCallback((languages: ProfileData['languages']) => updateData({ languages }), [updateData]);
  const onCustomSectionChange = useCallback(
    (updated: ProfileData['customSections'][number]) => {
      updateData((prev) => ({
        ...prev,
        customSections: prev.customSections.map((c) => (c.id === updated.id ? updated : c)),
      }));
    },
    [updateData],
  );
  const onDeleteCustomSection = useCallback(
    (id: string) => {
      updateData((prev) => ({
        ...prev,
        customSections: prev.customSections.filter((c) => c.id !== id),
      }));
      navigate(sectionHref('basics'));
    },
    [navigate, updateData],
  );
  const handleReorder = useCallback(
    (newOrder: SectionId[]) => {
      updateMeta({ sectionOrder: newOrder });
    },
    [updateMeta],
  );

  const performSave = useCallback(
    async (forceLatestVersion = false) => {
      if (saving) return;
      const currentDraft = draftRef.current;
      const { errors, summary } = validateDraftForSave(currentDraft, section);
      setSaveErrors(errors);
      if (summary) {
        setSaveError(summary);
        return;
      }

      setSaveError(null);
      setSaving(true);
      try {
        let ifMatch = versionRef.current;
        if (forceLatestVersion) {
          const latest = await profileApi.getEditor();
          ifMatch = latest.version ?? 0;
          versionRef.current = ifMatch;
        }

        const preparedData = prepareDataForSave(currentDraft.data);
        const body = {
          data: preparedData,
          sectionOrder: currentDraft.meta.sectionOrder,
          levelsFrom: currentDraft.meta.levelsFrom,
          levelsTo: currentDraft.meta.levelsTo,
          targetRoles: currentDraft.meta.targetRoles,
          ...(section === 'target' ? { techStack: currentDraft.meta.techStack } : {}),
          workTypes: currentDraft.meta.workTypes,
          salaryMin: currentDraft.meta.salaryMin,
          salaryMax: currentDraft.meta.salaryMax,
          salaryCurrency: currentDraft.meta.salaryCurrency,
          remotePolicy: currentDraft.meta.remotePolicy,
          hybridOnsiteDays: currentDraft.meta.hybridOnsiteDays,
          availability: currentDraft.meta.availability,
          sponsorshipRequired: currentDraft.meta.sponsorshipRequired,
          openToRemote: currentDraft.meta.openToRemote,
          experienceLevel: currentDraft.meta.experienceLevel,
          jobDomain: currentDraft.meta.jobDomain,
          goalLocation: currentDraft.meta.goalLocation,
        };

        const saved = await profileApi.saveEditor(body, ifMatch);
        versionRef.current = saved.version ?? (ifMatch != null ? ifMatch + 1 : 0);
        const nextBaseline = buildDraftFromResponse(saved);
        setBaseline(nextBaseline);
        // Do not clobber edits typed while this save was in flight.
        if (draftRef.current === currentDraft) setDraft(nextBaseline);
        setSaveErrors({});
        setSaveFlash(true);
        window.setTimeout(() => setSaveFlash(false), 1800);
      } catch (e: unknown) {
        setSaveError(friendlyError(e, 'Could not save your profile. Please try again.'));
      } finally {
        setSaving(false);
      }
    },
    [saving, section],
  );

  const handleDiscard = useCallback(() => {
    if (!baseline) return;
    setDraft(baseline);
    setSaveErrors({});
    setSaveError(null);
  }, [baseline]);

  if (loading && !baseline) {
    return <AppLoader layout="block" label="Loading profile…" className="p-6" />;
  }

  if (loadError && !baseline) {
    return (
      <div className="p-6 space-y-3">
        <p className="text-sm text-[rgb(var(--nc-error))] dark:text-red-400">{loadError}</p>
        <button
          type="button"
          className="rounded-lg border border-[rgb(var(--nc-outline-variant))] px-3 py-1.5 text-sm font-medium text-[rgb(var(--nc-primary))] hover:bg-[rgb(var(--nc-surface-container-high))]"
          onClick={() => void hydrateFromServer(true)}
        >
          Retry
        </button>
      </div>
    );
  }

  const custom =
    typeof section === 'string' && section.startsWith('custom:')
      ? draft.data.customSections.find((c) => `custom:${c.id}` === section)
      : undefined;

  return (
    <div className="profile-editor w-full pb-24 pt-2">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold tracking-tight text-[rgb(var(--nc-on-surface))]">
          Your profile
        </h1>
        <div className="flex flex-wrap items-center gap-3">
          <Link
            to="/account/profile/import"
            className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border border-primary/25 bg-primary/10 px-3.5 text-sm font-medium text-primary transition-colors hover:bg-primary/15"
          >
            <Upload className="h-4 w-4 shrink-0" aria-hidden="true" />
            Import from Resume
          </Link>
          <Link
            to="/account/resume"
            className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border border-outline-variant bg-transparent px-3.5 text-sm font-medium text-on-surface transition-colors hover:bg-surface-container-high"
          >
            See base resume
            <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </Link>
        </div>
      </header>

      <div className="mb-6">
        <StrengthMeter percent={strength.percent} hint={strength.hint} />
      </div>

      <div className="flex flex-col gap-8 md:flex-row md:items-start lg:gap-10 pb-8">
        <aside className="w-full shrink-0 md:w-[230px] md:sticky md:top-4 md:self-start md:max-h-[calc(100vh-6rem)] md:overflow-y-auto md:pb-8">
          <div className="flex flex-col gap-4">
            <SectionNav entries={entries} activeId={current?.id} onReorder={handleReorder} />
            <p className="text-[11px] text-pretty text-[rgb(var(--nc-on-surface-variant))]">
              Drag to reorder. Click Save to keep your section order.
            </p>
            <button
              type="button"
              className="w-full rounded-lg border border-dashed border-[rgb(var(--nc-outline-variant))] px-3 py-2 text-sm text-[rgb(var(--nc-on-surface-variant))] hover:bg-[rgb(var(--nc-surface-container-high))]"
              onClick={() => {
                const count = draft.data.customSections.filter((c) => c.title.startsWith('Untitled section')).length;
                const id = newId();
                updateData((prev) => ({
                  ...prev,
                  customSections: [
                    ...prev.customSections,
                    {
                      id,
                      title: count > 0 ? `Untitled section ${count + 1}` : 'Untitled section',
                      format: 'ENTRIES',
                      countsAs: 'EXTRA_ACTIVITIES',
                      items: [],
                    },
                  ],
                }));
                navigate(sectionHref(`custom:${id}`));
              }}
            >
              + Add a section
            </button>
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          {current ? (
            <section className="flex flex-col gap-5 rounded-2xl border border-[rgb(var(--nc-outline-variant))] bg-[rgb(var(--nc-surface-container))] p-5 sm:p-6 shadow-sm">
              <header className="flex flex-col gap-1">
                <h2 className="text-xl font-semibold tracking-tight text-[rgb(var(--nc-on-surface))]">
                  {current.title}
                </h2>
                <p className="text-sm text-pretty text-[rgb(var(--nc-on-surface-variant))]">
                  {current.optional && 'Optional. '}
                  {current.hint}
                </p>
              </header>

              <div className="min-w-0">
                {section === 'basics' && (
                  <BasicsSection basics={draft.data.basics} onChange={onBasicsChange} saveErrors={saveErrors} />
                )}
                {section === 'summary' && <SummarySection basics={draft.data.basics} onChange={onBasicsChange} />}
                {section === 'experience' && <ExperienceSection items={draft.data.experience} onChange={onExperienceChange} />}
                {section === 'volunteering' && <VolunteeringSection items={draft.data.experience} onChange={onExperienceChange} />}
                {section === 'projects' && <ProjectsSection items={draft.data.projects} onChange={onProjectsChange} />}
                {section === 'education' && <EducationSection items={draft.data.education} onChange={onEducationChange} />}
                {section === 'certifications' && (
                  <CertificationsSection items={draft.data.certifications} onChange={onCertificationsChange} />
                )}
                {section === 'publications' && (
                  <PublicationsSection items={draft.data.publications} onChange={onPublicationsChange} />
                )}
                {section === 'references' && <ReferencesSection items={draft.data.references} onChange={onReferencesChange} />}
                {section === 'skills' && <SkillsSection items={draft.data.skills} onChange={onSkillsChange} />}
                {section === 'languages' && <LanguagesSection items={draft.data.languages} onChange={onLanguagesChange} />}
                {section === 'target' && <TargetSection meta={draft.meta} onChange={updateMeta} />}
                {custom && (
                  <CustomSectionEditor
                    section={custom}
                    onChange={onCustomSectionChange}
                    onDelete={() => onDeleteCustomSection(custom.id)}
                  />
                )}
              </div>

              {saveError ? (
                <div
                  role="alert"
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200"
                >
                  <p className="min-w-0 flex-1">{saveError}</p>
                  {saveError.includes('updated elsewhere') ? (
                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        disabled={saving}
                        className="rounded-md bg-red-700 px-2.5 py-1 text-xs font-medium text-white hover:bg-red-800 disabled:opacity-50"
                        onClick={() => void performSave(true)}
                      >
                        Overwrite with my changes
                      </button>
                      <button
                        type="button"
                        disabled={saving}
                        className="rounded-md border border-red-300 px-2.5 py-1 text-xs font-medium hover:bg-red-100 dark:border-red-700 dark:hover:bg-red-900/50"
                        onClick={() => {
                          setSaveError(null);
                          void hydrateFromServer(true);
                        }}
                      >
                        Reload latest profile
                      </button>
                    </div>
                  ) : null}
                </div>
              ) : null}

              <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-[rgb(var(--nc-outline-variant))] pt-4">
                {previous ? (
                  <Link
                    to={sectionHref(previous.id)}
                    className="text-sm font-medium text-[rgb(var(--nc-primary))] hover:underline"
                  >
                    ← {previous.label}
                  </Link>
                ) : (
                  <span />
                )}

                <div className="flex flex-wrap items-center gap-2.5">
                  {dirty && !saving ? (
                    <span className="text-xs font-medium text-amber-700 dark:text-amber-300">
                      Unsaved changes
                    </span>
                  ) : null}
                  {saveFlash && !dirty ? (
                    <span className="text-xs font-medium text-emerald-700 dark:text-emerald-300">
                      Saved
                    </span>
                  ) : null}
                  {dirty ? (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={handleDiscard}
                      className="inline-flex items-center rounded-lg border border-[rgb(var(--nc-outline-variant))] px-3 py-2 text-sm font-medium text-[rgb(var(--nc-on-surface-variant))] hover:bg-[rgb(var(--nc-surface-container-high))] disabled:opacity-50"
                    >
                      Discard
                    </button>
                  ) : null}
                  <button
                    type="button"
                    disabled={saving || !dirty}
                    onClick={() => void performSave(false)}
                    className="inline-flex items-center gap-2 rounded-lg bg-[rgb(var(--nc-primary))] px-4 py-2 text-sm font-medium text-[rgb(var(--nc-on-primary))] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    {saving ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        Saving…
                      </>
                    ) : (
                      'Save'
                    )}
                  </button>
                </div>

                {next ? (
                  <Link
                    to={sectionHref(next.id)}
                    className="inline-flex items-center rounded-lg border border-[rgb(var(--nc-outline-variant))] bg-[rgb(var(--nc-surface-container-lowest))] px-3 py-2 text-sm font-medium text-[rgb(var(--nc-primary))] hover:bg-[rgb(var(--nc-surface-container-high))]"
                  >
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
              </footer>
            </section>
          ) : null}
        </div>
      </div>
    </div>
  );
}
