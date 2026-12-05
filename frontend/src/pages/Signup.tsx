/**
 * Signup - account creation, then onboarding.
 */
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import ReCAPTCHA from 'react-google-recaptcha';
import { PageMeta } from '@/components/PageMeta';
import { SignupPageShell } from '@/components/auth/SignupPageShell';
import { CAPTCHA_ENABLED, RecaptchaBlock } from '@/components/auth/RecaptchaBlock';
import { AppLoader } from '@/components/ui/AppLoader';
import { BRAND_NAME, legalPaths } from '@/lib/brand';
import { authApi } from '@/services/api';
import { clearOnboardingVerification } from '@/lib/onboardingVerification';
import { clearPendingSignup, writePendingSignup } from '@/lib/pendingSignup';
import { tokenStore } from '@/lib/tokenStore';
import { writePendingGoogleConsents } from '@/lib/pendingGoogleConsents';
import { writeAnalyticsConsent } from '@/lib/cookieConsent';
import { evaluatePasswordStrength, passwordComplexityHint } from '@/lib/passwordRules';
import { mapSignupIntentError } from '@/lib/authErrors';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Signup() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const sessionExpired = searchParams.get('reason') === 'session_expired';

  useEffect(() => {
    if (!sessionExpired) return;
    tokenStore.clear();
    clearPendingSignup();
    clearOnboardingVerification();
    void authApi.logout().catch(() => {
      /* clear HttpOnly cookies best-effort */
    });
  }, [sessionExpired]);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [aiProcessingAccepted, setAiProcessingAccepted] = useState(false);
  const [marketingAccepted, setMarketingAccepted] = useState(false);
  const [analyticsAccepted, setAnalyticsAccepted] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const captchaRef = useRef<ReCAPTCHA>(null);

  const strength = evaluatePasswordStrength(password);
  const busy = submitting;

  const buildConsents = () => ({
    termsAccepted,
    aiProcessingAccepted,
    marketingAccepted,
    analyticsAccepted,
  });

  const validateConsents = (): string | null => {
    if (!termsAccepted) {
      return 'You must accept the Terms of Service and Privacy Policy to continue.';
    }
    if (!aiProcessingAccepted) {
      return 'AI processing consent is required to upload and parse your CV during onboarding.';
    }
    return null;
  };

  const persistConsents = () => {
    const consents = buildConsents();
    writePendingGoogleConsents(consents);
    writeAnalyticsConsent(analyticsAccepted);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!name.trim()) {
      setError('Please enter your full name.');
      return;
    }
    const trimmedEmail = email.trim();
    if (!EMAIL_PATTERN.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!strength.acceptable) {
      setError(
        password.length === 0 ? 'Please choose a password.' : passwordComplexityHint(),
      );
      return;
    }
    const consentError = validateConsents();
    if (consentError) {
      setError(consentError);
      return;
    }
    if (CAPTCHA_ENABLED && !captchaToken) {
      setError('Complete the security check below.');
      return;
    }

    const refreshCaptcha = () => {
      captchaRef.current?.reset();
      setCaptchaToken(null);
    };

    setSubmitting(true);
    try {
      const consents = buildConsents();
      const intent = await authApi.createSignupIntent({
        email: trimmedEmail,
        password,
        consents,
        ...(name.trim() ? { name: name.trim() } : {}),
        ...(captchaToken ? { captchaToken } : {}),
      });

      persistConsents();
      writePendingSignup({
        signupIntentId: intent.signupIntentId,
        email: trimmedEmail,
        expiresAt: intent.expiresAt,
        ...(name.trim() ? { name: name.trim() } : {}),
        consents,
      });
      navigate('/onboarding', { replace: true });
    } catch (err: unknown) {
      refreshCaptcha();
      setError(mapSignupIntentError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SignupPageShell>
      <PageMeta title={`Sign up - ${BRAND_NAME}`} />

      <div className="login-form">
        <Link
          to="/"
          className="inline-block text-[17px] font-medium tracking-tight text-[var(--login-ink)] hover:text-[var(--login-accent-ink)] transition-colors mb-10"
        >
          {BRAND_NAME}
        </Link>

        <h1 className="text-[32px] leading-[1.1] font-medium tracking-[-0.02em] text-[var(--login-ink)] mb-8">
          Sign up
        </h1>

        {sessionExpired && (
          <div
            role="status"
            className="mb-5 px-4 py-3 rounded-[10px] bg-[#e6f4f2] border border-[color:var(--login-hairline)] text-[var(--login-ink)] text-sm"
          >
            Your sign-up session expired. Enter your details again to continue.
          </div>
        )}

        <form className="space-y-5" onSubmit={handleSubmit} noValidate>
          {error && (
            <div
              role="alert"
              aria-live="polite"
              className="px-4 py-3 rounded-[10px] bg-error-container border border-error text-on-error-container text-sm"
            >
              {error}
            </div>
          )}

          <div className="space-y-4">
            <div className="space-y-1.5">
              <label
                className="block text-[13px] leading-4 font-medium text-[var(--login-ink)]"
                htmlFor="name"
              >
                Full name
              </label>
              <input
                className="login-input"
                id="name"
                name="name"
                type="text"
                autoComplete="name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Jane Doe"
                disabled={busy}
              />
            </div>

            <div className="space-y-1.5">
              <label
                className="block text-[13px] leading-4 font-medium text-[var(--login-ink)]"
                htmlFor="email"
              >
                Email
              </label>
              <input
                className="login-input"
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (error) setError('');
                }}
                placeholder="jane@example.com"
                disabled={busy}
              />
            </div>

            <div className="space-y-1.5">
              <label
                className="block text-[13px] leading-4 font-medium text-[var(--login-ink)]"
                htmlFor="password"
              >
                Password
              </label>
              <input
                className="login-input"
                id="password"
                name="password"
                type="password"
                autoComplete="new-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={busy}
              />
              {password.length > 0 && strength.label ? (
                <p className="text-[13px] leading-4 text-[var(--login-muted)]" aria-live="polite">
                  {strength.label}
                </p>
              ) : null}
            </div>
          </div>

          <div className="space-y-4 rounded-[12px] border border-[color:var(--login-hairline)] bg-[var(--login-raised)] p-4">
            <label className="flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                className="mt-0.5 w-4 h-4 rounded border-[color:var(--login-hairline)] text-[var(--login-accent)] focus:ring-[var(--login-accent)]"
                checked={termsAccepted}
                onChange={(e) => setTermsAccepted(e.target.checked)}
                disabled={busy}
                required
              />
              <span className="text-[14px] leading-5 text-[var(--login-secondary)]">
                I agree to the{' '}
                <Link
                  to={legalPaths.terms}
                  className="text-[var(--login-accent)] hover:text-[var(--login-accent-ink)]"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Terms of Service
                </Link>{' '}
                and{' '}
                <Link
                  to={legalPaths.privacy}
                  className="text-[var(--login-accent)] hover:text-[var(--login-accent-ink)]"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Privacy Policy
                </Link>
              </span>
            </label>

            <label className="flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                className="mt-0.5 w-4 h-4 rounded border-[color:var(--login-hairline)] text-[var(--login-accent)] focus:ring-[var(--login-accent)]"
                checked={aiProcessingAccepted}
                onChange={(e) => setAiProcessingAccepted(e.target.checked)}
                disabled={busy}
                required
              />
              <span className="text-[14px] leading-5 text-[var(--login-secondary)]">
                I consent to AI processing of my CV and profile for job matching and career skills
              </span>
            </label>

            <label className="flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                className="mt-0.5 w-4 h-4 rounded border-[color:var(--login-hairline)] text-[var(--login-accent)] focus:ring-[var(--login-accent)]"
                checked={marketingAccepted}
                onChange={(e) => setMarketingAccepted(e.target.checked)}
                disabled={busy}
              />
              <span className="text-[14px] leading-5 text-[var(--login-secondary)]">
                Send me product tips and job digests (optional)
              </span>
            </label>

            <label className="flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                className="mt-0.5 w-4 h-4 rounded border-[color:var(--login-hairline)] text-[var(--login-accent)] focus:ring-[var(--login-accent)]"
                checked={analyticsAccepted}
                onChange={(e) => setAnalyticsAccepted(e.target.checked)}
                disabled={busy}
              />
              <span className="text-[14px] leading-5 text-[var(--login-secondary)]">
                Help improve {BRAND_NAME} with anonymous usage analytics (optional)
              </span>
            </label>
          </div>

          {CAPTCHA_ENABLED && (
            <RecaptchaBlock
              ref={captchaRef}
              onChange={setCaptchaToken}
              onExpired={() => setCaptchaToken(null)}
              className="flex justify-center py-2"
            />
          )}

          <button type="submit" disabled={busy} className="login-btn-primary">
            {submitting ? <AppLoader layout="inline" size="sm" /> : 'Continue to profile'}
          </button>
        </form>

        <p className="mt-8 text-[14px] text-[var(--login-secondary)]">
          Already have an account?{' '}
          <Link
            className="font-medium text-[var(--login-accent)] hover:text-[var(--login-accent-ink)] transition-colors"
            to="/login"
          >
            Sign in
          </Link>
        </p>
      </div>
    </SignupPageShell>
  );
}
