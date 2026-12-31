import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** A yellow marker behind a few words, like a zine pull quote. */
export function Highlight({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <mark
      className={cn(
        'rounded-lg bg-wz-yellow px-[0.3em] pb-[0.02em] pt-[0.1em] text-wz-navy [box-decoration-break:clone] [-webkit-box-decoration-break:clone]',
        className,
      )}
    >
      {children}
    </mark>
  );
}
