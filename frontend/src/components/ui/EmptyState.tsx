/**
 * Task 141 - EmptyState
 * Reusable empty-state component used across all pages/lists.
 */
import { ReactNode } from 'react';
import { AppLoader } from '@/components/ui/AppLoader';

type Props = {
  /** Icon element - typically a lucide icon */
  icon?: ReactNode;
  /** Primary bold message */
  message: string;
  /** Optional softer sub-text */
  description?: string;
  /** CTA button label */
  cta?: string;
  /** CTA click handler */
  onCta?: () => void;
  /** Whether the CTA button is in a loading/disabled state */
  ctaLoading?: boolean;
  /** Optional second action (e.g. "or do X") */
  secondaryCta?: string;
  onSecondaryCta?: () => void;
};

export default function EmptyState({
  icon,
  message,
  description,
  cta,
  onCta,
  ctaLoading = false,
  secondaryCta,
  onSecondaryCta,
}: Props) {
  return (
    <div
      className="bg-surface-container-lowest border border-outline-variant rounded-2xl p-14
                 flex flex-col items-center text-center"
    >
      {icon && (
        <div
          className="w-16 h-16 bg-surface-container-low rounded-full flex items-center
                     justify-center mb-5"
        >
          {icon}
        </div>
      )}

      <h3 className="text-lg font-bold text-on-surface mb-1">{message}</h3>

      {description && (
        <p className="text-sm text-on-surface-variant mb-6 max-w-sm leading-relaxed">
          {description}
        </p>
      )}

      {cta && onCta && (
        <div className="flex flex-col sm:flex-row items-center gap-3">
          <button
            onClick={onCta}
            disabled={ctaLoading}
            className="px-7 py-3 bg-primary text-on-primary rounded-xl font-bold
                       text-sm hover:opacity-90 transition-all disabled:opacity-50"
          >
            {ctaLoading ? <AppLoader layout="inline" size="sm" label="Loading…" /> : cta}
          </button>

          {secondaryCta && onSecondaryCta && (
            <button
              onClick={onSecondaryCta}
              className="px-5 py-3 text-sm font-semibold text-on-surface-variant
                         hover:text-on-surface transition-colors"
            >
              {secondaryCta}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

EmptyState.displayName = 'EmptyState';
