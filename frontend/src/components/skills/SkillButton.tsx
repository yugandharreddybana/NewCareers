import { SkillState } from '@/types';
import { CheckCircle2, Lock, AlertCircle, Play } from 'lucide-react';
import { motion } from 'framer-motion';
import { AppLoader } from '@/components/ui/AppLoader';

interface Props {
  skillId?: string;
  label: string;
  icon?: React.ReactNode;
  state?: SkillState;
  active?: boolean;
  onClick: () => void;
  onQuickRun?: () => void;
  disabled?: boolean;
  className?: string;
}

export default function SkillButton({ label, icon, state = 'idle', onClick, disabled, className }: Props) {
  // locked implies disabled unless caller passes disabled={false} (upgrade CTA).
  const isDisabled = state === 'loading' || (disabled ?? state === 'locked');

  const styles: Record<SkillState, { bg: string, text: string, border: string, icon: React.ReactNode }> = {
    idle: { 
      bg: 'bg-surface-container-lowest hover:bg-surface-container-low', 
      text: 'text-on-surface', 
      border: 'border-outline-variant hover:border-brand-vibrant/30',
      icon: icon || <Play size={14} className="text-on-surface-variant group-hover:text-brand-vibrant" />
    },
    loading: { 
      bg: 'bg-brand-vibrant/5', 
      text: 'text-brand-vibrant', 
      border: 'border-brand-vibrant/20',
      icon: <AppLoader layout="inline" size="sm" />
    },
    done: { 
      bg: 'bg-emerald-50 hover:bg-emerald-100', 
      text: 'text-emerald-700', 
      border: 'border-emerald-200',
      icon: <CheckCircle2 size={14} />
    },
    locked: { 
      bg: 'bg-surface-container-low opacity-60', 
      text: 'text-on-surface-variant', 
      border: 'border-outline-variant',
      icon: <Lock size={14} />
    },
    error: { 
      bg: 'bg-rose-50 hover:bg-rose-100', 
      text: 'text-rose-700', 
      border: 'border-rose-200',
      icon: <AlertCircle size={14} />
    },
  };

  const current = styles[state] || styles.idle;

  return (
    <button
      type="button"
      disabled={isDisabled}
      onClick={onClick}
      className={`
        group relative flex items-center gap-3 px-4 py-3 rounded-2xl text-xs font-bold uppercase tracking-wider
        transition-all duration-300 border shadow-sm active:scale-95
        ${current.bg} ${current.text} ${current.border} ${className || ''}
      `}
    >
      <div className={`shrink-0 flex items-center justify-center transition-transform group-hover:scale-110`}>
        {current.icon}
      </div>
      
      <span className="flex-1 truncate text-left">
        {state === 'loading' ? labelToLoading(label) : label}
      </span>

      {state === 'done' && (
        <motion.div 
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          className="w-1.5 h-1.5 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.6)]"
        />
      )}
    </button>
  );
}

function labelToLoading(label: string): string {
  const map: Record<string, string> = {
    'Full Evaluation':   'Evaluating',
    'Tailor My CV':      'Tailoring',
    'Research Company':  'Researching',
    'Draft Outreach':    'Drafting',
    'Apply Assistant':   'Preparing',
    'Prep Interview':    'Building kit',
    'Compare All':       'Comparing',
    'Triage All':        'Triaging',
  };
  return map[label] ?? label + '...';
}
