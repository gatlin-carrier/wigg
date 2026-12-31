import { forwardRef } from 'react';
import { Link, type LinkProps } from 'react-router-dom';
import { cn } from '@/lib/utils';

/** A rounded link that reads as a pill: category shortcuts and type filters. `active` marks the current one. */
export const PillLink = forwardRef<HTMLAnchorElement, LinkProps & { active?: boolean }>(
  ({ active = false, className, ...props }, ref) => (
    <Link
      ref={ref}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border-[1.5px] px-4 font-mono text-xs tracking-wide transition-colors duration-200 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:px-5 sm:text-sm',
        active
          ? 'border-wz-ink bg-wz-ink text-wz-navy'
          : 'border-wz-ink/40 bg-transparent text-foreground hover:border-wz-ink hover:bg-wz-ink hover:text-wz-navy',
        className,
      )}
      {...props}
    />
  ),
);
PillLink.displayName = 'PillLink';
