/**
 * Login - email/password sign-in with optional word CAPTCHA and 2FA step.
 */
import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { useAuth } from '@/context/authCtx';
import { PageMeta } from '@/components/PageMeta';
import { LoginPageShell } from '@/components/auth/LoginPageShell';
import { WordCaptchaField } from '@/components/auth/WordCaptchaField';
import { AppLoader } from '@/components/ui/AppLoader';
import {
  LOGIN_BRAND,
  LOGIN_EMAIL_LABEL,
  LOGIN_EMAIL_PLACEHOLDER,
  LOGIN_FOOTER_CTA,
  LOGIN_FOOTER_PREFIX,
  LOGIN_FORGOT_PASSWORD,
  LOGIN_PASSWORD_LABEL,
  LOGIN_REMEMBER_LABEL,
  LOGIN_SUBMIT_LABEL,
  LOGIN_WELCOME,
} from '@/components/auth/loginCopy';
import { LOGIN_WORD_CAPTCHA_REQUIRED } from '@/lib/env';
import { GENERIC_LOGIN_ERROR } from '@/lib/authErrors';
import { OtpInput } from '@/components/auth/OtpInput';
import { isApiError } from '@/types';

const EMAIL_PARAM_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function safeEmailFromParam(raw: string | null): string {
  const trimmed = raw?.trim() ?? '';
  return EMAIL_PARAM_PATTERN.test(trimmed) ? trimmed : '';
}

export default function Login() {
  const { signIn, completeTwoFactor, actionLoading } = useAuth();
  const [searchParams] = useSearchParams();
  const sessionExpired = searchParams.get('reason') === 'session_expired';
  const prefillEmail = safeEmailFromParam(searchParams.get('email'));

  const [form, setForm] = useState(() => ({
    email: prefillEmail,
    password: '',
  }));
  const [rememberMe, setRememberMe] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [emailSubmitting, setEmailSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [captchaRequired, setCaptchaRequired] = useState(LOGIN_WORD_CAPTCHA_REQUIRED);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [captchaKey, setCaptchaKey] = useState(0);
  const [twoFactorChallenge, setTwoFactorChallenge] = useState<string | null>(null);
  const [twoFactorCode, setTwoFactorCode] = useState('');
  const errorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const email = safeEmailFromParam(searchParams.get('email'));
    if (!email) return;
    setForm((f) => (f.email === email ? f : { ...f, email }));
    const params = new URLSearchParams(searchParams);
    params.delete('email');
    const qs = params.toString();
    const next = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
    window.history.replaceState({}, '', next);
  }, [searchParams]);

  const busy = emailSubmitting || actionLoading;
  const showTwoFactorStep = Boolean(twoFactorChallenge);
  const showCaptcha = captchaRequired || LOGIN_WORD_CAPTCHA_REQUIRED;

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const focusError = () => {
    requestAnimationFrame(() => errorRef.current?.focus());
  };

  const refreshCaptcha = () => {
    setCaptchaKey((k) => k + 1);
    setCaptchaToken(null);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!EMAIL_PARAM_PATTERN.test(form.email.trim())) {
      setError(GENERIC_LOGIN_ERROR);
      focusError();
      return;
    }

    if (!form.password || form.password.length < 8) {
      setError(GENERIC_LOGIN_ERROR);
      focusError();
      return;
    }

    if (showCaptcha && !captchaToken) {
      setError('Please enter the security check characters.');
      focusError();
      return;
    }

    setEmailSubmitting(true);
    try {
      await signIn(form.email, form.password, {
        rememberMe,
        ...(showCaptcha && captchaToken ? { captchaToken } : {}),
      });
    } catch (err: unknown) {
      if (
        err instanceof Error &&
        err.message === 'TWO_FACTOR_REQUIRED' &&
        'challengeToken' in err &&
        typeof (err as { challengeToken?: string }).challengeToken === 'string'
      ) {
        setTwoFactorChallenge((err as { challengeToken: string }).challengeToken);
        setTwoFactorCode('');
        setError('');
        return;
      }
      if (isApiError(err) && err.captchaRequired) {
        setCaptchaRequired(true);
        refreshCaptcha();
      }
      setError(GENERIC_LOGIN_ERROR);
      if (showCaptcha) refreshCaptcha();
      focusError();
    } finally {
      setEmailSubmitting(false);
    }
  };

  const submitTwoFactor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!twoFactorChallenge || twoFactorCode.length !== 6) return;
    setError('');
    try {
      await completeTwoFactor(twoFactorChallenge, twoFactorCode, rememberMe);
      setTwoFactorChallenge(null);
      setTwoFactorCode('');
    } catch {
      setError(GENERIC_LOGIN_ERROR);
      setTwoFactorCode('');
      if (showCaptcha) refreshCaptcha();
      focusError();
    }
  };

  const cancelTwoFactor = () => {
    setTwoFactorChallenge(null);
    setTwoFactorCode('');
    setError('');
  };

  return (
    <LoginPageShell>
      <PageMeta title={`${LOGIN_SUBMIT_LABEL} - ${LOGIN_BRAND}`} />

      <div className="login-form">
        <Link
          to="/"
          className="inline-block text-[17px] font-medium tracking-tight text-[var(--login-ink)] hover:text-[var(--login-accent-ink)] transition-colors mb-10"
        >
          {LOGIN_BRAND}
        </Link>

        <h1 className="text-[32px] leading-[1.1] font-medium tracking-[-0.02em] text-[var(--login-ink)] mb-8">
          {LOGIN_WELCOME}
        </h1>

        {sessionExpired && (
          <div
            role="status"
            className="mb-5 px-4 py-3 rounded-[10px] bg-[#e6f4f2] border border-[color:var(--login-hairline)] text-[var(--login-ink)] text-sm"
          >
            Your session expired. Sign in again to continue.
          </div>
        )}

        {error && (
          <div
            ref={errorRef}
            role="alert"
            aria-live="polite"
            tabIndex={-1}
            className="mb-5 px-4 py-3 rounded-[10px] bg-error-container border border-error text-on-error-container text-sm outline-none"
          >
            {error}
          </div>
        )}

        {showTwoFactorStep ? (
          <form onSubmit={submitTwoFactor} className="space-y-5" noValidate>
            <p className="text-[14px] leading-5 text-[var(--login-secondary)]">
              Enter the 6-digit code from your authenticator app
            </p>
            <OtpInput
              value={twoFactorCode}
              onChange={setTwoFactorCode}
              length={6}
              disabled={busy}
            />
            <button
              type="submit"
              disabled={busy || twoFactorCode.length !== 6}
              className="login-btn-primary"
            >
              {actionLoading ? <AppLoader layout="inline" size="sm" /> : 'Verify and sign in'}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={cancelTwoFactor}
              className="w-full text-[14px] text-[var(--login-muted)] hover:text-[var(--login-ink)] transition-colors"
            >
              Back to password
            </button>
          </form>
        ) : (
          <form onSubmit={submit} className="space-y-5" noValidate>
            <div className="space-y-1.5">
              <label
                htmlFor="email"
                className="block text-[13px] leading-4 font-medium text-[var(--login-ink)]"
              >
                {LOGIN_EMAIL_LABEL}
              </label>
              <input
                className="login-input"
                id="email"
                name="email"
                placeholder={LOGIN_EMAIL_PLACEHOLDER}
                required
                type="email"
                autoComplete="email"
                value={form.email}
                onChange={set('email')}
                disabled={busy}
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-3">
                <label
                  htmlFor="password"
                  className="block text-[13px] leading-4 font-medium text-[var(--login-ink)]"
                >
                  {LOGIN_PASSWORD_LABEL}
                </label>
                <Link
                  className="text-[13px] text-[var(--login-accent)] hover:text-[var(--login-accent-ink)] transition-colors"
                  to="/forgot-password"
                >
                  {LOGIN_FORGOT_PASSWORD}
                </Link>
              </div>
              <div className="relative">
                <input
                  className="login-input pr-11"
                  id="password"
                  name="password"
                  required
                  type={showPw ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={form.password}
                  onChange={set('password')}
                  disabled={busy}
                />
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  aria-label={showPw ? 'Hide password' : 'Show password'}
                  disabled={busy}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[var(--login-muted)] hover:text-[var(--login-ink)] transition-colors disabled:opacity-60"
                >
                  {showPw ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            {showCaptcha && (
              <WordCaptchaField
                key={captchaKey}
                value={captchaToken}
                onChange={setCaptchaToken}
                disabled={busy}
              />
            )}

            <div className="flex items-center">
              <input
                id="remember"
                name="remember"
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                disabled={busy}
                className="w-4 h-4 rounded border-[color:var(--login-hairline)] text-[var(--login-accent)] focus:ring-[var(--login-accent)] cursor-pointer disabled:opacity-60"
              />
              <label
                htmlFor="remember"
                className="ml-2.5 block text-[14px] text-[var(--login-secondary)] cursor-pointer"
              >
                {LOGIN_REMEMBER_LABEL}
              </label>
            </div>

            <button type="submit" disabled={busy} className="login-btn-primary">
              {emailSubmitting ? (
                <AppLoader layout="inline" size="sm" />
              ) : (
                LOGIN_SUBMIT_LABEL
              )}
            </button>
          </form>
        )}

        <p className="mt-8 text-[14px] text-[var(--login-secondary)]">
          {LOGIN_FOOTER_PREFIX}{' '}
          <Link
            className="font-medium text-[var(--login-accent)] hover:text-[var(--login-accent-ink)] transition-colors"
            to="/signup"
          >
            {LOGIN_FOOTER_CTA}
          </Link>
        </p>
      </div>
    </LoginPageShell>
  );
}
