import { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { authApi, type WordCaptchaChallenge } from '@/services/api';
import { WORD_CAPTCHA_CODE_LENGTH, wordCaptchaSvgDataUrl } from '@/lib/wordCaptcha';
import { AppLoader } from '@/components/ui/AppLoader';

type Props = {
  value: string | null;
  onChange: (token: string | null) => void;
  disabled?: boolean;
  onRefresh?: () => void;
};

const inputClass =
  'w-full px-4 py-3 text-sm border border-outline-variant rounded-xl bg-surface-container-lowest text-on-surface focus:outline-none focus:ring-2 focus:ring-[#022c22]/15 focus:border-[#022c22] transition-colors placeholder:text-on-surface-variant disabled:opacity-60 uppercase tracking-widest font-mono';

export function WordCaptchaField({ value: _value, onChange, disabled, onRefresh }: Props) {
  const [challenge, setChallenge] = useState<WordCaptchaChallenge | null>(null);
  const [answer, setAnswer] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadChallenge = useCallback(async () => {
    setLoading(true);
    setError('');
    setAnswer('');
    onChange(null);
    try {
      const next = await authApi.getWordCaptchaChallenge();
      setChallenge(next);
      onRefresh?.();
    } catch {
      setError('Could not load security check. Please try again.');
      setChallenge(null);
    } finally {
      setLoading(false);
    }
  }, [onChange, onRefresh]);

  useEffect(() => {
    void loadChallenge();
  }, [loadChallenge]);

  useEffect(() => {
    if (!challenge) {
      onChange(null);
      return;
    }
    const trimmed = answer.trim();
    if (trimmed.length >= WORD_CAPTCHA_CODE_LENGTH) {
      onChange(`${challenge.challengeId}:${trimmed}`);
    } else {
      onChange(null);
    }
  }, [answer, challenge, onChange]);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label htmlFor="word-captcha" className="block text-xs font-semibold text-on-surface">
          Security check
        </label>
        <button
          type="button"
          onClick={() => void loadChallenge()}
          disabled={disabled || loading}
          className="inline-flex items-center gap-1 text-xs font-medium text-[#10b981] hover:text-[#047857] disabled:opacity-50 transition-colors"
          aria-label="Refresh security check"
        >
          {loading ? <AppLoader layout="inline" size="sm" /> : <RefreshCw size={12} />}
          Refresh
        </button>
      </div>

      <div className="flex items-stretch gap-3 rounded-xl border border-outline-variant bg-gradient-to-br from-surface-container-low to-surface-container-lowest px-4 py-3 min-h-[52px]">
        {loading ? (
          <div className="flex flex-1 items-center justify-center py-1">
            <AppLoader layout="inline" size="sm" />
          </div>
        ) : error ? (
          <p className="flex-1 text-xs text-red-600 py-1">{error}</p>
        ) : challenge?.imageSvg ? (
          <img
            src={wordCaptchaSvgDataUrl(challenge.imageSvg)}
            alt=""
            className="flex flex-1 items-center justify-center select-none overflow-hidden max-h-14 mx-auto"
            aria-hidden
          />
        ) : null}
      </div>

      <input
        id="word-captcha"
        name="word-captcha"
        className={inputClass}
        type="text"
        inputMode="text"
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        placeholder="Type the characters shown"
        maxLength={WORD_CAPTCHA_CODE_LENGTH}
        value={answer}
        onChange={e => setAnswer(e.target.value.toUpperCase())}
        disabled={disabled || loading || !challenge}
        aria-describedby="word-captcha-hint"
      />
      <p id="word-captcha-hint" className="text-[11px] text-on-surface-variant">
        Enter the jumbled characters left to right. Not case-sensitive.
      </p>
    </div>
  );
}
