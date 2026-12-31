import { cn } from '@/lib/utils';

/** The 2.0 WIGG wordmark: mono capitals with a pink full stop. */
export function Wordmark({
  className,
  dot = true,
  'aria-hidden': ariaHidden,
}: {
  className?: string;
  dot?: boolean;
  'aria-hidden'?: boolean;
}) {
  return (
    <span aria-hidden={ariaHidden} className={cn('font-mono text-sm font-bold tracking-[0.3em] text-foreground', className)}>
      WIGG{dot && <span className="text-wz-pink">.</span>}
    </span>
  );
}
