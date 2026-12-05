import { AppLoader } from '@/components/ui/AppLoader';

type Props = {
  label: string;
  hint?: string;
  className?: string;
};

const DEFAULT_HINT = 'This usually takes 15-45 seconds while AI tailors to the job.';

/** Canonical in-modal loader for AI skills. */
export function SkillLoadingState({ label, hint = DEFAULT_HINT, className = '' }: Props) {
  return (
    <div
      className={`flex flex-col items-center justify-center ${className}`}
      data-testid="skill-loading-state"
    >
      <AppLoader layout="block" label={label} />
      {hint && (
        <p className="text-xs text-on-surface-variant/80 text-center max-w-xs px-4">
          {hint}
        </p>
      )}
    </div>
  );
}
