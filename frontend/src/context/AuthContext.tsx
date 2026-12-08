/**
 * AuthContext.tsx - single source of truth for authentication state.
 */
import {
  useState, useEffect,
  useCallback, useRef, type ReactNode,
} from 'react';
import {
  AuthCtx,
  type SignUpInput,
  type UpdateProfilePayload,
} from '@/context/authCtx';
import type { User } from '@/types';
import {
  authApi,
  profileApi,
  ensureFreshSession,
  initCsrfToken,
  AUTH_REFRESHED_EVENT,
  AUTH_LOGGED_OUT_EVENT,
  shouldSkipInitialSessionProbe,
  shouldRedirectOnAuthFailure,
} from '@/services/api';
import { redirectOnSessionExpired, markSessionExpired } from '@/lib/onboardingSession';
import { tokenStore } from '@/lib/tokenStore';
import { clearOnboardingVerification } from '@/lib/onboardingVerification';
import { clearPendingSignup, type SignupConsents } from '@/lib/pendingSignup';
import {
  clearPendingGoogleConsents,
  resolveGoogleSignInConsents,
} from '@/lib/pendingGoogleConsents';
import { clearPendingGoogleLink } from '@/lib/pendingGoogleLink';
import { syncLocalAnalyticsConsentToBackend } from '@/lib/cookieConsent';
import { queryClient } from '@/lib/queryClient';
import { queryKeys } from '@/lib/queryKeys';
import { SUBSCRIPTION_QUERY_KEY } from '@/lib/subscriptionUtils';
import { payloadAffectsPipelineMatch } from '@/lib/profileMerge';
import { invalidatePipelineAfterProfileChange, resetPipelineSkillsSync } from '@/hooks/queries/useJobs';
import type { Profile } from '@/types';
import { DEV_BYPASS } from '@/lib/env';
import { DEV_BYPASS_USER } from '@/lib/devBypassUser';
import { DEV_DEMO_ACCOUNT } from '@/lib/devDemoAccount';

export type {
  OnboardingWorkEntry,
  OnboardingEducationEntry,
  UpdateProfilePayload,
} from '@/context/authCtx';

/** sessionStorage: explicit sign-out while VITE_DEV_BYPASS_GUARDS is on. */
const DEV_BYPASS_SIGNED_OUT_KEY = 'co:dev-bypass-signed-out';

function readDevBypassSignedOut(): boolean {
  if (!DEV_BYPASS || typeof sessionStorage === 'undefined') return false;
  try {
    return sessionStorage.getItem(DEV_BYPASS_SIGNED_OUT_KEY) === '1';
  } catch {
    return false;
  }
}

function writeDevBypassSignedOut(signedOut: boolean): void {
  if (!DEV_BYPASS || typeof sessionStorage === 'undefined') return;
  try {
    if (signedOut) sessionStorage.setItem(DEV_BYPASS_SIGNED_OUT_KEY, '1');
    else sessionStorage.removeItem(DEV_BYPASS_SIGNED_OUT_KEY);
  } catch {
    /* ignore quota / private mode */
  }
}

const usernameFromEmail = (email: string): string => {
  const local = email.split('@')[0] ?? '';
  return local.toLowerCase().replace(/[^a-z0-9._-]/g, '') || 'user';
};

const isUsernameTakenError = (err: unknown): boolean => {
  if (!err || typeof err !== 'object') return false;
  const maybe = err as {
    response?: { status?: number; data?: { error?: string } };
    normalizedMessage?: string;
  };
  if (maybe.response?.status === 409) return true;
  const msg = (maybe.normalizedMessage ?? maybe.response?.data?.error ?? '').toLowerCase();
  return msg.includes('username');
};

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUserState] = useState<User | null>(
    DEV_BYPASS && !readDevBypassSignedOut() ? DEV_BYPASS_USER : null,
  );
  const [sessionLoading, setSessionLoading] = useState(!DEV_BYPASS || readDevBypassSignedOut());
  const [actionLoading, setActionLoading] = useState(false);
  const bypassSignedOutRef = useRef(readDevBypassSignedOut());

  const setUser = useCallback((u: User | null) => {
    // ponytail: auto-inject synthetic user only until the user explicitly signs out
    if (DEV_BYPASS && !u && !bypassSignedOutRef.current) {
      setUserState(DEV_BYPASS_USER);
      return;
    }
    setUserState(u);
    if (!u) tokenStore.clear();
  }, []);

  const clearBypassSignedOut = useCallback(() => {
    bypassSignedOutRef.current = false;
    writeDevBypassSignedOut(false);
  }, []);

  const inFlightMe = useRef<Promise<User | null> | null>(null);

  const refresh = useCallback(async (): Promise<User | null> => {
    if (DEV_BYPASS) {
      // Explicit sign-out must stick — do not auto seed-login back to dashboard.
      if (bypassSignedOutRef.current) {
        setUserState(null);
        tokenStore.clear();
        return null;
      }
      // Prefer existing cookies; only seed-login when /me fails (avoids login rate limits).
      try {
        await initCsrfToken();
        try {
          const me = await authApi.me();
          setUserState(me);
          return me;
        } catch {
          /* no session yet */
        }
        const login = await authApi.login({
          email: DEV_DEMO_ACCOUNT.email,
          password: DEV_DEMO_ACCOUNT.password,
        });
        const real = login.user ?? (await authApi.me());
        setUserState(real);
        return real;
      } catch {
        // ponytail: keep UI navigable, but pages must handle API 401s with error states
        setUserState(DEV_BYPASS_USER);
        return DEV_BYPASS_USER;
      }
    }

    if (inFlightMe.current) return inFlightMe.current;

    const promise = (async (): Promise<User | null> => {
      if (shouldSkipInitialSessionProbe()) {
        setUser(null);
        return null;
      }

      try {
        await ensureFreshSession();
      } catch {
        const hadSession = tokenStore.hasRefreshOrCookie() || tokenStore.hasAccess();
        tokenStore.clear();
        setUser(null);
        queryClient.removeQueries({ queryKey: SUBSCRIPTION_QUERY_KEY });
        if (hadSession && typeof window !== 'undefined') {
          const path = window.location.pathname;
          if (shouldRedirectOnAuthFailure(path, false)) {
            markSessionExpired();
            redirectOnSessionExpired(path);
          }
        }
        return null;
      }

      if (!tokenStore.hasAccess() && !tokenStore.hasRefreshOrCookie()) {
        setUser(null);
        return null;
      }

      try {
        const fresh = await authApi.me();
        setUser(fresh);
        if (fresh) void syncLocalAnalyticsConsentToBackend();
        return fresh;
      } catch {
        tokenStore.clear();
        setUser(null);
        queryClient.removeQueries({ queryKey: SUBSCRIPTION_QUERY_KEY });
        if (typeof window !== 'undefined') {
          const path = window.location.pathname;
          if (shouldRedirectOnAuthFailure(path, false)) {
            markSessionExpired();
            redirectOnSessionExpired(path);
          }
        }
        return null;
      }
    })().finally(() => { inFlightMe.current = null; });

    inFlightMe.current = promise;
    return promise;
  }, [setUser]);

  useEffect(() => {
    refresh().finally(() => setSessionLoading(false));
  }, [refresh]);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const onRefreshed = () => {
      if (inFlightMe.current) return;
      void refresh();
    };
    const onLoggedOut = () => {
      // DEV_BYPASS: never flip mid-edit to the synthetic "Dev User" placeholder.
      // Re-seed the demo session so subsequent writes keep working.
      if (DEV_BYPASS && !bypassSignedOutRef.current) {
        void refresh();
        return;
      }
      setUser(null);
      queryClient.removeQueries({ queryKey: SUBSCRIPTION_QUERY_KEY });
    };

    window.addEventListener(AUTH_REFRESHED_EVENT, onRefreshed);
    window.addEventListener(AUTH_LOGGED_OUT_EVENT, onLoggedOut);
    return () => {
      window.removeEventListener(AUTH_REFRESHED_EVENT, onRefreshed);
      window.removeEventListener(AUTH_LOGGED_OUT_EVENT, onLoggedOut);
    };
  }, [refresh, setUser]);

  const signIn = useCallback(async (
    email: string,
    password: string,
    options?: { rememberMe?: boolean; captchaToken?: string },
  ): Promise<User> => {
    setActionLoading(true);
    try {
      const loginBody: Parameters<typeof authApi.login>[0] = {
        email: email.trim(),
        password,
      };
      if (options?.rememberMe) loginBody.rememberMe = true;
      if (options?.captchaToken) loginBody.captchaToken = options.captchaToken;
      const data = await authApi.login(loginBody);
      clearBypassSignedOut();
      clearPendingSignup();
      clearOnboardingVerification();
      setUser(data.user);
      void syncLocalAnalyticsConsentToBackend();
      return data.user;
    } finally {
      setActionLoading(false);
    }
  }, [setUser, clearBypassSignedOut]);

  const signUp = useCallback(async (input: SignUpInput): Promise<User> => {
    setActionLoading(true);
    try {
      const baseUsername = usernameFromEmail(input.email);
      const attempts: string[] = [baseUsername];
      const usedSuffixes = new Set<number>();

      // Cryptographically secure random suffixes for username collision retries.
      const randomSuffix = (): number => {
        const buf = new Uint32Array(1);
        if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
          crypto.getRandomValues(buf);
          return 1000 + ((buf[0] ?? 0) % 9000);
        }
        return Math.floor(Math.random() * 9000 + 1000);
      };

      while (attempts.length < 5) {
        const suffix = randomSuffix();
        if (usedSuffixes.has(suffix)) continue;
        usedSuffixes.add(suffix);
        attempts.push(`${baseUsername}${suffix}`);
      }

      let lastError: unknown;
      for (const username of attempts) {
        try {
          const data = await authApi.signup({
            name: input.name,
            email: input.email,
            signupIntentId: input.signupIntentId,
            username,
            consents: input.consents,
            ...(input.emailVerificationId ? { emailVerificationId: input.emailVerificationId } : {}),
          });
          clearBypassSignedOut();
          setUser(data.user);
          void syncLocalAnalyticsConsentToBackend();
          return data.user;
        } catch (err) {
          lastError = err;
          if (!isUsernameTakenError(err)) throw err;
        }
      }
      throw lastError instanceof Error
        ? new Error(
            'Could not create your account. Please try again or contact support.',
            { cause: lastError },
          )
        : new Error('Could not create your account. Please try again or contact support.');
    } finally {
      setActionLoading(false);
    }
  }, [setUser, clearBypassSignedOut]);

  const signInWithGoogle = useCallback(async (
    idToken: string,
    rememberMe?: boolean,
    consents?: SignupConsents,
    captchaToken?: string,
  ): Promise<User> => {
    setActionLoading(true);
    try {
      const resolvedConsents = resolveGoogleSignInConsents(consents);
      const data = await authApi.google(idToken, rememberMe, resolvedConsents, captchaToken);
      clearBypassSignedOut();
      clearPendingGoogleConsents();
      clearPendingSignup();
      clearOnboardingVerification();
      setUser(data.user);
      void syncLocalAnalyticsConsentToBackend();
      return data.user;
    } finally {
      setActionLoading(false);
    }
  }, [setUser, clearBypassSignedOut]);

  const signOut = useCallback(async (): Promise<void> => {
    // DEV_BYPASS used to re-inject Dev User here, so GuestRoute bounced /login → /dashboard.
    if (DEV_BYPASS) {
      bypassSignedOutRef.current = true;
      writeDevBypassSignedOut(true);
    }
    setActionLoading(true);
    try { await authApi.logout(); }
    finally {
      setUser(null);
      clearPendingSignup();
      clearPendingGoogleConsents();
      clearPendingGoogleLink();
      clearOnboardingVerification();
      try {
        queryClient.clear();
        resetPipelineSkillsSync();
      } catch {
        // Cache clear best-effort - user already signed out above
      }
      setActionLoading(false);
    }
  }, [setUser]);

  const updateProfile = useCallback(async (data: UpdateProfilePayload): Promise<Profile> => {
    const cached = queryClient.getQueryData<Profile>(queryKeys.profile.current());
    const serverProfile = await profileApi.update(data, cached?.version);
    queryClient.setQueryData(queryKeys.profile.current(), serverProfile);
    if (payloadAffectsPipelineMatch(data)) {
      invalidatePipelineAfterProfileChange();
    }
    if (data.onboarded === true || data.name?.trim()) {
      setUserState(prev => {
        if (!prev) return prev;
        return {
          ...prev,
          ...(data.onboarded === true ? { onboarded: true } : {}),
          ...(data.name?.trim() ? { name: data.name.trim() } : {}),
        };
      });
    }
    return serverProfile;
  }, []);

  const forgotPassword = useCallback(async (email: string): Promise<void> => {
    await authApi.forgotPassword(email);
  }, []);

  const resetPassword = useCallback(
    async (email: string, otp: string, newPassword: string): Promise<void> => {
      const accessToken = tokenStore.getAccess();
      await authApi.resetPassword({
        email,
        otp,
        newPassword,
        ...(accessToken ? { accessToken } : {}),
      });
    },
    [],
  );

  return (
    <AuthCtx.Provider value={{
      user,
      isAdmin: user?.role === 'ADMIN',
      loading: sessionLoading,
      actionLoading,
      setUser,
      refresh,
      signOut, signIn, signInWithGoogle, signUp, updateProfile,
      forgotPassword, resetPassword,
    }}>
      {children}
    </AuthCtx.Provider>
  );
}
