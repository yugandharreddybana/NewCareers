import { cn } from '@/lib/utils';

/** App-wide Command Surface loader mark — Sweep only. */
export type CmdLoaderSize = 'sm' | 'md' | 'lg';

/** Locked to Sweep for the whole app. */
export const ACTIVE_CMD_LOADER = 'sweep' as const;

const SIZE_CLASS: Record<CmdLoaderSize, string> = {
  sm: 'cmd-loader-mark--sm',
  md: 'cmd-loader-mark--md',
  lg: 'cmd-loader-mark--lg',
};

type Props = {
  size?: CmdLoaderSize;
  className?: string;
};

/** Pure visual mark used by AppLoader (inline / block / overlay). */
export function CmdLoaderMark({ size = 'md', className }: Props) {
  return (
    <span
      className={cn('cmd-loader-mark', SIZE_CLASS[size], className)}
      aria-hidden
      data-variant="sweep"
    >
      <span className="cmd-loader-sweep" />
    </span>
  );
}

export default CmdLoaderMark;
