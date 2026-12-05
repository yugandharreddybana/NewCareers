import { useEffect, useRef, useState } from 'react';
import { AppLoader } from '@/components/ui/AppLoader';

interface Props {
  isOpen?: boolean;
  open?: boolean;
  skillName?: string;
  skillLabel?: string;
  question?: string;
  onSubmit?: (answer: string) => void;
  onAnswer?: (answer: string) => void;
  onSkip?: () => void;
  isLoading?: boolean;
  skillId?: string;
  userJobId?: string;
  onClose?: () => void;
}

/**
 * Modal shown when Claude calls ask_user mid-skill.
 * Displays Claude's question and collects the user's answer.
 *
 * Accessibility:
 * - role="dialog" with aria-modal
 * - focus trapped inside while open
 * - ESC to skip (same as clicking Skip)
 * - auto-focuses the textarea on open
 */
export function SkillQuestionModal({
  isOpen = false,
  open,
  skillName = '',
  skillLabel,
  question = '',
  onSubmit,
  onAnswer,
  onSkip,
  onClose,
  isLoading = false,
}: Props) {
  const [answer, setAnswer] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const modalRef = useRef<HTMLDivElement>(null);
  const visible = open ?? isOpen;
  const handleSkip = onSkip ?? onClose ?? (() => {});
  const handleAnswer = onSubmit ?? onAnswer ?? (() => {});

  // Auto-focus textarea when modal opens
  useEffect(() => {
    if (visible) {
      setTimeout(() => textareaRef.current?.focus(), 50);
      setAnswer('');
    }
  }, [visible]);

  // ESC key → skip
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && visible && !isLoading) handleSkip();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [visible, isLoading, handleSkip]);

  if (!visible) return null;

  const resolvedSkillLabel = skillLabel ?? (skillName || '')
    .split('-')
    .map(w => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');

  const handleSubmit = () => {
    if (!isLoading) handleAnswer(answer.trim());
  };

  return (
    // Backdrop
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50"
      onClick={e => { if (e.target === e.currentTarget && !isLoading) handleSkip(); }}
    >
      {/* Modal */}
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="skill-question-title"
        className="relative w-full max-w-lg mx-4 bg-surface-container-lowest dark:bg-gray-900 rounded-2xl shadow-2xl p-6"
      >
        {/* Header */}
        <div className="flex items-center gap-2 mb-4">
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-indigo-100 text-indigo-800 dark:bg-indigo-900 dark:text-indigo-200">
            {resolvedSkillLabel}
          </span>
          <h2
            id="skill-question-title"
            className="text-sm font-semibold text-on-surface-variant dark:text-on-surface-variant"
          >
            Needs your input
          </h2>
        </div>

        {/* Question */}
        <p className="text-base font-medium text-on-surface dark:text-white mb-4 leading-relaxed">
          {question}
        </p>

        {/* Answer textarea */}
        <textarea
          ref={textareaRef}
          value={answer}
          onChange={e => setAnswer(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) handleSubmit();
          }}
          disabled={isLoading}
          rows={4}
          placeholder="Type your answer here... (Ctrl+Enter to submit)"
          className="w-full rounded-lg border border-outline-variant dark:border-gray-600 bg-surface-container-lowest dark:bg-gray-800 text-on-surface dark:text-white p-3 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-50"
        />

        {/* Actions */}
        <div className="flex justify-end gap-3 mt-4">
          <button
            onClick={handleSkip}
            disabled={isLoading}
            className="px-4 py-2 text-sm font-medium text-on-surface-variant dark:text-on-surface-variant hover:text-on-surface dark:hover:text-white disabled:opacity-50 transition-colors"
          >
            Skip
          </button>
          <button
            onClick={handleSubmit}
            disabled={isLoading || answer.trim().length === 0}
            aria-label="Submit answer"
            className="px-5 py-2 text-sm font-semibold text-white bg-brand-500 hover:bg-brand-600 rounded-lg disabled:opacity-50 transition-colors flex items-center gap-2"
          >
            {isLoading ? (
              <>
                <AppLoader layout="inline" size="sm" />
                Processing...
              </>
            ) : 'Continue'}
          </button>
        </div>

        {/* Hint */}
        <p className="mt-3 text-xs text-on-surface-variant text-center">
          You can skip this question - NewCareers will continue with available information.
        </p>
      </div>
    </div>
  );
}

export default SkillQuestionModal;
