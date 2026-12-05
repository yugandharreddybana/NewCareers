import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { PageMeta } from '@/components/PageMeta';
import { AppLoader } from '@/components/ui/AppLoader';
import { useJobsList } from '@/hooks/queries';
import { skillsApi } from '@/services/skillsApi';
import { queryKeys } from '@/lib/queryKeys';
import { SUBSCRIPTION_QUERY_KEY } from '@/lib/subscriptionUtils';
import { formatSkillTokens } from '@/lib/formatSkillTokens';
import { getUserFacingErrorMessage } from '@/lib/userFacingError';
import { useNavigate } from 'react-router-dom';
import type { SkillName } from '@/types/skills';
import { ChevronDown, ChevronUp, Play, Download, CheckCircle2, Sparkles, Lock } from 'lucide-react';
import toast from 'react-hot-toast';
import { useSubscription } from '@/hooks/useSubscription';
import {
  SKILL_CATALOG,
  isSkillEntitled,
  planDisplayName,
} from '@/lib/skillCatalog';

const TECHNICAL_SKILL_ERROR_RE =
  /exception|stack|nullpointer|\bat\s+[\w.$]+\(|timeout of \d+ms|com\.careerops|org\.springframework|java\./i;

const SKILL_LIST = SKILL_CATALOG.filter(s => s.scope === 'job');

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function formatSkillOutput(data: unknown): string {
  if (!data) return '';
  if (typeof data === 'string') return data;
  if (isRecord(data) && typeof data.text === 'string') return data.text;
  if (!isRecord(data)) return String(data);

  return Object.entries(data)
    .map(([key, value]) => {
      const formattedKey = key
        .replace(/_/g, ' ')
        .replace(/\b\w/g, l => l.toUpperCase());

      if (Array.isArray(value)) {
        return `${formattedKey}:\n${value.map(v => `  • ${isRecord(v) ? JSON.stringify(v) : v}`).join('\n')}`;
      }
      if (isRecord(value)) {
        return `${formattedKey}:\n${Object.entries(value).map(([k, v]) => `  • ${k.replace(/_/g, ' ')}: ${v}`).join('\n')}`;
      }
      return `${formattedKey}: ${value}`;
    })
    .join('\n\n');
}

export default function Skills() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { effectivePlan, subscription } = useSubscription();
  const { data: jobsData, isLoading: loading } = useJobsList();
  const jobs = jobsData?.items ?? [];
  const [expandedJobId, setExpandedJobId] = useState<string | null>(null);
  const [runningSkills, setRunningSkills] = useState<Record<string, boolean>>({});
  const [downloadingSkills, setDownloadingSkills] = useState<Record<string, boolean>>({});
  const [skillResults, setSkillResults] = useState<Record<string, string>>({});
  const [skillTokens, setSkillTokens] = useState<Record<string, number | null>>({});

  useEffect(() => {
    if (jobs.length > 0) {
      setExpandedJobId(prev => prev ?? jobs[0]!.userJobId);
    }
  }, [jobs]);

  const handleRunSkill = async (jobId: string, skillId: SkillName) => {
    const skill = SKILL_LIST.find(s => s.id === skillId);
    if (skill && !isSkillEntitled(skillId, effectivePlan ?? 'FREE', subscription?.allowedSkills)) {
      void navigate(`/billing?upgrade=${skill.minPlan === 'ENTERPRISE' ? 'ENTERPRISE' : 'PRO'}`);
      return;
    }
    const key = `${jobId}-${skillId}`;
    setRunningSkills(prev => ({ ...prev, [key]: true }));
    try {
      const res = await skillsApi.start({ skillName: skillId, userJobId: jobId });
      if (res.type === 'RESULT') {
        if (res.data && typeof res.data === 'object') {
          const textValue = formatSkillOutput(res.data);
          setSkillResults(prev => ({ ...prev, [key]: textValue }));
        }
        const tokens =
          typeof res.tokensUsed === 'number' && Number.isFinite(res.tokensUsed)
            ? res.tokensUsed
            : isRecord(res.data) && typeof res.data.tokensUsed === 'number' && Number.isFinite(res.data.tokensUsed)
              ? res.data.tokensUsed
              : null;
        setSkillTokens(prev => ({ ...prev, [key]: tokens }));
        void queryClient.invalidateQueries({ queryKey: queryKeys.usage.limits() });
        void queryClient.invalidateQueries({ queryKey: SUBSCRIPTION_QUERY_KEY });
        toast.success(`${skillId.replace('-', ' ')} completed successfully!`);
      } else if (res.type === 'ERROR') {
        setSkillResults(prev => {
          const copy = { ...prev };
          delete copy[key];
          return copy;
        });
        setSkillTokens(prev => {
          const copy = { ...prev };
          delete copy[key];
          return copy;
        });
        const rawMsg = res.errorMessage?.trim();
        const safeMsg =
          rawMsg && !TECHNICAL_SKILL_ERROR_RE.test(rawMsg)
            ? rawMsg
            : `Failed to run ${skillId.replace('-', ' ')}`;
        toast.error(safeMsg);
      } else if (res.type === 'PROFILE_INCOMPLETE') {
        const missing = res.missingFields?.length ? ` (${res.missingFields.join(', ')})` : '';
        toast.error(`Complete your profile${missing} before running ${skillId.replace('-', ' ')}.`);
      } else if (res.type === 'QUESTION') {
        toast('This skill needs follow-up answers - open the job details Skills tab to continue.', {
          icon: '💬',
        });
      }
    } catch (err: unknown) {
      toast.error(getUserFacingErrorMessage(err, `Failed to run ${skillId.replace('-', ' ')}`));
    } finally {
      setRunningSkills(prev => ({ ...prev, [key]: false }));
    }
  };

  const handleDownloadSkill = async (jobId: string, skillId: SkillName) => {
    const key = `${jobId}-${skillId}`;
    setDownloadingSkills(prev => ({ ...prev, [key]: true }));
    try {
      if (skillId === 'tailor-resume') {
        await skillsApi.downloadResumePdf(jobId);
      } else {
        await skillsApi.downloadSkillPdf(jobId, skillId);
      }
      toast.success(`PDF generated for ${skillId.replace('-', ' ')}`);
    } catch (err: unknown) {
      toast.error(getUserFacingErrorMessage(err, `Failed to download ${skillId.replace('-', ' ')}`));
    } finally {
      setDownloadingSkills(prev => ({ ...prev, [key]: false }));
    }
  };

  return (
    <>
      <PageMeta title="AI Skills - NewCareers" />
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-on-surface tracking-tight flex items-center gap-2">
            <Sparkles className="text-indigo-600 w-6 h-6" />
            AI Skills Coach
          </h1>
          <p className="text-sm text-on-surface-variant mt-1">
            Run advanced AI skills directly within any of your job role contexts.
          </p>
        </div>

        {loading && (
          <AppLoader layout="block" label="Loading skills..." className="h-64" />
        )}

        {!loading && jobs.length === 0 && (
          <div className="flex flex-col items-center justify-center h-48 border border-dashed border-outline-variant rounded-xl text-on-surface-variant bg-surface-container-lowest p-6">
            <span className="text-4xl mb-2">📂</span>
            <p className="text-sm text-center">No job roles found. Create a job role first to use skills.</p>
          </div>
        )}

        {!loading && jobs.map(job => {
          const isExpanded = expandedJobId === job.userJobId;
          return (
            <div key={job.userJobId} className="mb-4 border border-outline-variant bg-surface-container-lowest rounded-xl shadow-sm overflow-hidden transition-all duration-300">
              <button
                type="button"
                onClick={() => setExpandedJobId(isExpanded ? null : job.userJobId)}
                className="w-full flex items-center justify-between px-6 py-4 bg-surface-container-low/50 hover:bg-surface-container-low transition-colors text-left"
              >
                <div>
                  <h2 className="text-base font-semibold text-on-surface">
                    {job.title}
                  </h2>
                  <p className="text-xs text-on-surface-variant mt-0.5">
                    {job.company} • {job.location || 'Remote'}
                  </p>
                </div>
                {isExpanded ? <ChevronUp className="w-5 h-5 text-on-surface-variant" /> : <ChevronDown className="w-5 h-5 text-on-surface-variant" />}
              </button>

              {isExpanded && (
                <div className="p-6 bg-surface-container-lowest border-t border-outline-variant">
                  <div className="flex flex-col gap-4">
                    {SKILL_LIST.map(skill => {
                      const key = `${job.userJobId}-${skill.id}`;
                      const isRunning = runningSkills[key];
                      const isDownloading = downloadingSkills[key];
                      const resultText = skillResults[key];
                      const tokenLabel = formatSkillTokens(skillTokens[key]);
                      const entitled = isSkillEntitled(
                        skill.id,
                        effectivePlan ?? 'FREE',
                        subscription?.allowedSkills,
                      );

                      return (
                        <div key={skill.id} className={[
                          'p-4 rounded-xl border transition flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4',
                          entitled
                            ? 'border-outline-variant hover:border-indigo-100 bg-surface-container-low/30 hover:bg-surface-container-lowest hover:shadow-sm'
                            : 'border-outline-variant bg-surface-container-low/50 opacity-90',
                        ].join(' ')}>
                          <div className="flex items-start gap-3 flex-1 min-w-0">
                            <span className="material-symbols-outlined text-[22px] text-secondary mt-0.5">
                              {entitled ? skill.icon : 'lock'}
                            </span>
                            <div className="flex-1 min-w-0">
                              <h4 className="text-sm font-semibold text-on-surface truncate flex items-center gap-2">
                                {skill.label}
                                {!entitled ? (
                                  <span className="text-[10px] font-bold uppercase text-primary bg-primary/10 px-2 py-0.5 rounded">
                                    {planDisplayName(skill.minPlan)}
                                  </span>
                                ) : null}
                              </h4>
                              <p className="text-xs text-on-surface-variant mt-0.5 line-clamp-2">
                                {entitled
                                  ? skill.description
                                  : `Available on ${planDisplayName(skill.minPlan)}. Upgrade to unlock.`}
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-col gap-2 w-full sm:w-auto sm:min-w-[220px]">
                            <div className="flex gap-2">
                              <button
                                onClick={() => handleRunSkill(job.userJobId, skill.id)}
                                disabled={isRunning}
                                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-bold uppercase tracking-wider text-white bg-brand-500 hover:bg-brand-600 disabled:opacity-50 transition rounded-xl"
                              >
                                {isRunning ? (
                                  <AppLoader layout="inline" size="sm" />
                                ) : entitled ? (
                                  <Play className="w-3.5 h-3.5" />
                                ) : (
                                  <Lock className="w-3.5 h-3.5" />
                                )}
                                {isRunning ? 'Running' : entitled ? 'Run' : 'Upgrade'}
                              </button>

                              <button
                                onClick={() => handleDownloadSkill(job.userJobId, skill.id)}
                                disabled={isDownloading}
                                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-bold uppercase tracking-wider border border-outline-variant text-on-surface bg-surface-container-lowest hover:bg-surface-container-low disabled:opacity-50 transition rounded-xl"
                              >
                                {isDownloading ? (
                                  <AppLoader layout="inline" size="sm" />
                                ) : (
                                  <Download className="w-3.5 h-3.5" />
                                )}
                                {isDownloading ? 'Downloading' : 'PDF'}
                              </button>
                            </div>

                            {tokenLabel && !resultText && (
                              <span className="inline-flex items-center self-start px-2.5 py-1 rounded-lg bg-violet-50 border border-violet-200 text-violet-700 text-xs font-semibold">
                                {tokenLabel}
                              </span>
                            )}

                            {resultText && (
                              <div className="mt-2 p-3 bg-surface-container-low border border-outline-variant rounded-lg text-xs text-on-surface-variant max-h-48 overflow-auto">
                                <div className="flex items-center justify-between gap-2 flex-wrap mb-1">
                                  <div className="flex items-center gap-1 font-semibold text-emerald-600">
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    <span>Output Generated:</span>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    {tokenLabel && (
                                      <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-violet-50 border border-violet-200 text-violet-700 text-[11px] font-semibold">
                                        {tokenLabel}
                                      </span>
                                    )}
                                    <button
                                      onClick={() => setSkillResults(prev => {
                                        const copy = { ...prev };
                                        delete copy[key];
                                        return copy;
                                      })}
                                      className="text-on-surface-variant hover:text-on-surface-variant font-medium text-xs bg-surface-container hover:bg-slate-200 px-2 py-0.5 rounded transition"
                                    >
                                      Close
                                    </button>
                                  </div>
                                </div>
                                <p className="whitespace-pre-wrap font-sans text-on-surface leading-relaxed">
                                  {resultText}
                                </p>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}
