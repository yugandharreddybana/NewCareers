import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';

import { isAxiosError } from 'axios';
import toast from 'react-hot-toast';

import { skillsApi } from '../services/skillsApi';
import { getUserFacingErrorMessage } from '@/lib/userFacingError';
import { sanitizeDashesDeep } from '@/lib/dashSanitize';
import { queryClient } from '@/lib/queryClient';
import { queryKeys } from '@/lib/queryKeys';
import { SUBSCRIPTION_QUERY_KEY } from '@/lib/subscriptionUtils';

import type {
  SkillName,
  UseSkillState,
  SkillStartRequest,
  SkillRunResponse,
} from '../types/skills';

/** Skills that must never pause for ask_user - auto-run only. */
const AUTO_RUN_SKILLS = new Set<SkillName>([
  'research',
  'evaluate',
  'tailor-resume',
  'cover-letter',
  'prep-interview',
  'salary-negotiation',
  'skills-gap-plan',
  'linkedin-optimize',
  'compare',
  'triage',
  'scan',
]);

const TECHNICAL_SKILL_ERROR_RE =
  /exception|stack|nullpointer|\bat\s+[\w.$]+\(|timeout of \d+ms|com\.careerops|org\.springframework|java\./i;

function sanitizeSkillBackendError(message?: string): string {
  const trimmed = message?.trim();
  if (!trimmed || TECHNICAL_SKILL_ERROR_RE.test(trimmed)) {
    if (import.meta.env.DEV && trimmed) {
      console.error('[dev] skill backend error:', trimmed);
    }
    return 'Skill execution failed. Please try again.';
  }
  return trimmed;
}

function extractTokensUsed(res: SkillRunResponse): number | null {
  if (typeof res.tokensUsed === 'number' && Number.isFinite(res.tokensUsed)) {
    return res.tokensUsed;
  }
  const dataTokens = res.data?.tokensUsed;
  if (typeof dataTokens === 'number' && Number.isFinite(dataTokens)) {
    return dataTokens;
  }
  return null;
}

function skillErrorMessage(err: unknown): string {
  if (isAxiosError(err)) {
    const isTimeout =
      err.code === 'ECONNABORTED' ||
      err.code === 'ETIMEDOUT' ||
      /\btimeout\b/i.test(err.message);
    if (isTimeout) {
      return 'Generation timed out while waiting for the AI service. No tokens were charged - please try again.';
    }
    return getUserFacingErrorMessage(err, 'Something went wrong. Please try again.');
  }
  if (err instanceof Error && err.message.startsWith('Unhandled skill response type:')) {
    return err.message;
  }
  return getUserFacingErrorMessage(err, 'Something went wrong. Please try again.');
}

function applySkillResponse(
  setSkillState: Dispatch<SetStateAction<UseSkillState>>,
  res: SkillRunResponse,
  activeSkillName: SkillName | null = null,
  invalidateUsage = true,
) {
  switch (res.type) {
    case 'RESULT':
      if (invalidateUsage) {
        void queryClient.invalidateQueries({ queryKey: queryKeys.usage.limits() });
        void queryClient.invalidateQueries({ queryKey: SUBSCRIPTION_QUERY_KEY });
      }
      setSkillState(prev => ({
        ...prev,
        state:    'done',
        data:     res.data
          ? sanitizeDashesDeep(res.data as Record<string, unknown>)
          : null,
        tokensUsed: extractTokensUsed(res),
        question: null,
        conversationId: null,
        missingFields: [],
        error: null,
        skillName: activeSkillName ?? prev.skillName,
      }));
      break;

    case 'QUESTION':
      if (activeSkillName && AUTO_RUN_SKILLS.has(activeSkillName)) {
        setSkillState(prev => ({
          ...prev,
          state: 'error',
          data: null,
          tokensUsed: null,
          question: null,
          conversationId: null,
          missingFields: [],
          error: 'This skill runs automatically. Click Re-run to try again.',
          skillName: activeSkillName,
        }));
        break;
      }
      setSkillState(prev => ({
        ...prev,
        state:          'waiting_answer',
        question:       res.question ?? null,
        conversationId: res.conversationId ?? null,
        error:          null,
        skillName:      activeSkillName ?? prev.skillName,
      }));
      break;

    case 'PROFILE_INCOMPLETE':
      setSkillState(prev => ({
        ...prev,
        state:         'profile_incomplete',
        data:          null,
        tokensUsed:    null,
        question:      null,
        conversationId: null,
        missingFields: res.missingFields ?? [],
        error:         null,
        skillName:     activeSkillName ?? prev.skillName,
      }));
      break;

    case 'ERROR':
      setSkillState(prev => ({
        ...prev,
        state:    'error',
        data:     null,
        tokensUsed: null,
        question: null,
        conversationId: null,
        error:    sanitizeSkillBackendError(res.errorMessage),
        skillName: activeSkillName ?? prev.skillName,
      }));
      break;

    default: {
      const exhaustiveCheck: never = res.type;
      throw new Error(`Unhandled skill response type: ${exhaustiveCheck}`);
    }
  }
}

/**
 * useSkill - state machine hook for running NewCareers skills.
 *
 * State transitions:
 *   idle → loading → done           (happy path)
 *   idle → loading → waiting_answer → loading → done  (ask_user flow)
 *   idle → loading → profile_incomplete               (missing CV/profile)
 *   idle → loading → error                            (API error)
 */
export function useSkill() {
  const [skillState, setSkillState] = useState<UseSkillState>({
    state:          'idle',
    data:           null,
    tokensUsed:     null,
    question:       null,
    conversationId: null,
    missingFields:  [],
    error:          null,
    skillName:      null,
  });

  const skillStateRef = useRef(skillState);
  useEffect(() => {
    skillStateRef.current = skillState;
  }, [skillState]);

  const prepareSkill = useCallback((skillName: SkillName) => {
    setSkillState(prev => ({
      ...prev,
      state:     'loading',
      skillName,
      data:      null,
      tokensUsed: null,
      question:  null,
      conversationId: null,
      missingFields: [],
      error:     null,
    }));
  }, []);

  const startSkill = useCallback(async (req: SkillStartRequest) => {
    setSkillState(prev => ({
      ...prev,
      state:     'loading',
      data:      null,
      tokensUsed: null,
      question:  null,
      conversationId: null,
      missingFields: [],
      error:     null,
      skillName: req.skillName,
    }));

    try {
      const res = await skillsApi.start(req);
      applySkillResponse(setSkillState, res);
    } catch (err: unknown) {
      setSkillState(prev => ({
        ...prev,
        state: 'error',
        data: null,
        tokensUsed: null,
        error: skillErrorMessage(err),
      }));
    }
  }, []);

  const handleAnswer = useCallback(async (answer: string) => {
    const { conversationId, skillName } = skillStateRef.current;
    if (!conversationId || !skillName) return;

    setSkillState(prev => ({
      ...prev,
      state: 'loading',
      question: null,
      error: null,
    }));

    try {
      const res = await skillsApi.reply({ conversationId, answer });
      applySkillResponse(setSkillState, res, skillName);
    } catch (err: unknown) {
      setSkillState(prev => ({
        ...prev,
        state: 'error',
        data: null,
        tokensUsed: null,
        error: skillErrorMessage(err),
      }));
    }
  }, []);

  const downloadPdf = useCallback(async (
    userJobId: string,
    skillName: string,
  ) => {
    try {
      if (skillName === 'tailor-resume') {
        await skillsApi.downloadResumePdf(userJobId);
      } else {
        await skillsApi.downloadSkillPdf(userJobId, skillName);
      }
      setSkillState(prev => ({ ...prev, error: null }));
    } catch (err: unknown) {
      const message = getUserFacingErrorMessage(err, 'PDF download failed. Please try again.');
      setSkillState(prev => ({ ...prev, error: message }));
      toast.error(message);
    }
  }, []);

  const reset = useCallback(() => {
    setSkillState({
      state:          'idle',
      data:           null,
      tokensUsed:     null,
      question:       null,
      conversationId: null,
      missingFields:  [],
      error:          null,
      skillName:      null,
    });
  }, []);

  const loadLastRun = useCallback(async (userJobId: string, skill: SkillName) => {
    try {
      const res = await skillsApi.getLastRun(userJobId, skill);
      if (!res) {
        return false;
      }
      if (res.type === 'RESULT' && res.data != null) {
        applySkillResponse(setSkillState, res, skill, false);
        return true;
      }
      if (res.type === 'ERROR') {
        return false;
      }
    } catch {
      // Any lookup failure means "no cached run" - never surface as a skill error.
    }
    return false;
  }, []);

  return {
    state:          skillState.state,
    data:           skillState.data,
    tokensUsed:     skillState.tokensUsed,
    question:       skillState.question,
    conversationId: skillState.conversationId,
    missingFields:  skillState.missingFields,
    error:          skillState.error,
    skillName:      skillState.skillName,
    isLoading:      skillState.state === 'loading',
    isDone:         skillState.state === 'done',
    needsAnswer:    skillState.state === 'waiting_answer',

    startSkill,
    prepareSkill,
    handleAnswer,
    downloadPdf,
    loadLastRun,
    reset,
  };
}
