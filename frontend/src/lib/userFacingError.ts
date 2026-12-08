import { isAxiosError } from 'axios';
import { isApiError } from '@/types';
import { IS_DEV } from '@/lib/env';
import { isSkillEntitlementLimit, parsePlanLimitResponse } from '@/lib/planLimitEvents';
import { getSkillCatalogItem, planDisplayName } from '@/lib/skillCatalog';
import type { SkillName } from '@/types/skills';
import type { SubscriptionPlanCode } from '@/services/billingApi';

/** Phrases safe to show when returned by our own validation layers (never third-party / stack traces). */
const SAFE_USER_PHRASE_PREFIXES = [
  'enter the',
  'upload your',
  'passwords do not match',
  'you must accept',
  'ai processing consent',
  'complete the security',
  'choose a',
  'please enter',
  'too many requests',
  'wait a moment',
  'matching is taking longer',
  'matching could not complete',
  'we could not detect',
  'daily token budget',
  'token budget',
  'select at least',
  'could not tailor',
  'could not generate',
  'ai generation failed',
  'ai generation timed out',
  'ai service is not configured',
  'taking longer than expected',
  'timed out',
  'answer is too long',
  'job not found',
  'no tailored resume',
  'no cover letter',
  'service temporarily unavailable',
  'pdf request was rejected',
  'pdf download is not available',
  'download was blocked',
  'backend unavailable',
  'sign in again',
  'empty pdf response',
  'skill execution failed',
  'select at least two jobs',
  'could not reach',
] as const;

const TECHNICAL_OR_PROVIDER_RE =
  /sql|exception|stack|undefined|null\s*pointer|nullpointer|hibp|breach|timeout of \d+ms|\bat\s+[\w.$]+\(|com\.careerops|org\.springframework|java\.|nvidiaservice|nvidia\s*api|\bnvidia\b|geminiservice|claudedirectservice|anthropic|openrouter|<[a-z/][^>]*>/i;

export function isTechnicalOrProviderDiagnostic(msg: string): boolean {
  const trimmed = msg.trim();
  if (!trimmed) return false;
  return isTechnicalHttpMessage(trimmed) || TECHNICAL_OR_PROVIDER_RE.test(trimmed);
}

function isSafeUserPhrase(msg: string): boolean {
  const lower = msg.trim().toLowerCase();
  if (!lower || lower.length > 200) return false;
  if (isTechnicalOrProviderDiagnostic(lower)) return false;
  return SAFE_USER_PHRASE_PREFIXES.some(prefix => lower.startsWith(prefix));
}

function skillEntitlementMessage(body: Record<string, unknown> | undefined): string | null {
  if (!body) return null;
  const payload = parsePlanLimitResponse(body);
  if (!payload || !isSkillEntitlementLimit(payload.feature)) return null;
  const catalog = payload.skillName
    ? getSkillCatalogItem(payload.skillName as SkillName)
    : undefined;
  const skillLabel =
    catalog?.label ?? (payload.skillName ? payload.skillName.replace(/-/g, ' ') : 'This skill');
  const required = payload.requiredPlan
    ? planDisplayName(payload.requiredPlan as SubscriptionPlanCode)
    : 'a higher plan';
  return `${skillLabel} is available on ${required}. Upgrade your plan to unlock it.`;
}

function statusFallback(
  status: number | undefined,
  fallback: string,
  body?: Record<string, unknown>,
): string {
  if (status === 401) {
    return 'Your session may have expired. Please sign in again.';
  }
  if (status === 402) {
    return (
      skillEntitlementMessage(body) ??
      'You have reached your plan limit for this feature. Upgrade your plan to continue.'
    );
  }
  if (status === 403) {
    return 'You do not have permission to perform this action.';
  }
  if (status === 404) {
    return 'This feature is temporarily unavailable. Refresh the page and try again.';
  }
  if (status === 409) {
    return 'This action could not be completed because of a conflict. Please refresh and try again.';
  }
  if (status === 429) {
    return 'Too many requests - wait a moment and try again.';
  }
  if (status === 503) {
    return 'Service temporarily unavailable. Please try again shortly.';
  }
  if (status && status >= 500) {
    if (IS_DEV && body) {
      const detail =
        typeof (body as { error?: string }).error === 'string'
          ? (body as { error: string }).error
          : typeof (body as { message?: string }).message === 'string'
            ? (body as { message: string }).message
            : null;
      if (detail && detail.trim() && !isTechnicalOrProviderDiagnostic(detail)) {
        console.error('[dev] server error detail:', detail);
        return `Server error (${status}): ${detail.trim().slice(0, 180)}`;
      }
    }
    return 'Our servers had trouble completing that request. Please try again shortly.';
  }
  return fallback;
}

function readStatus(error: unknown): number | undefined {
  if (isApiError(error)) return error.status;
  if (isAxiosError(error)) return error.response?.status;
  return undefined;
}

/** User-safe message - never raw HTTP codes or internal server diagnostics. */
export function getUserFacingErrorMessage(
  error: unknown,
  fallback = 'Something went wrong. Please try again.',
): string {
  const status = readStatus(error);

  if (isAxiosError(error)) {
    const isTimeout =
      error.code === 'ECONNABORTED' ||
      error.code === 'ETIMEDOUT' ||
      /\btimeout of \d+ms\b|\btimeout\b.*\bexceeded\b/i.test(error.message);
    if (isTimeout) {
      return 'The request timed out while waiting for the AI service. Please try again.';
    }
    const normalized = (error as { normalizedMessage?: string }).normalizedMessage;
    if (normalized && isSafeUserPhrase(normalized)) {
      return normalized;
    }
    const body = error.response?.data;
    if (body && typeof body === 'object') {
      const entitlement = skillEntitlementMessage(body as Record<string, unknown>);
      if (entitlement) return entitlement;
      const planLimit = (error as { planLimit?: { feature?: string } }).planLimit;
      if (planLimit && isSkillEntitlementLimit(planLimit.feature)) {
        const fromAttached = skillEntitlementMessage(planLimit as Record<string, unknown>);
        if (fromAttached) return fromAttached;
      }
      const msg = (body as { error?: string; message?: string }).error
        ?? (body as { message?: string }).message;
      if (msg && isSafeUserPhrase(msg)) return msg;
    }
    if (error.code === 'ERR_NETWORK' || !error.response) {
      return 'Could not reach the server. Check your connection and try again.';
    }
    return statusFallback(
      status,
      fallback,
      body && typeof body === 'object' ? (body as Record<string, unknown>) : undefined,
    );
  }

  if (isApiError(error)) {
    if (isSafeUserPhrase(error.normalizedMessage)) {
      return error.normalizedMessage;
    }
    return statusFallback(status, fallback);
  }

  if (error instanceof Error && error.message && isSafeUserPhrase(error.message)) {
    return error.message;
  }

  return fallback;
}

function isTechnicalHttpMessage(msg: string): boolean {
  const t = msg.trim();
  if (/^\d{3}$/.test(t)) return true;
  if (/request failed with status code \d{3}/i.test(t)) return true;
  if (/^HTTP \d{3}/i.test(t)) return true;
  if (t === 'not found' || t === 'network error') return true;
  return false;
}
