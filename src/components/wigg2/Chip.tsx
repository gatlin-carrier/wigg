import { forwardRef, type HTMLAttributes } from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cn } from '@/lib/utils';

/** A small outlined pill: a genre, a tag, or (with asChild) a link such as a category shortcut. */
export const Chip = forwardRef<HTMLSpanElement, HTMLAttributes<HTMLSpanElement> & { asChild?: boolean }>(
  ({ className, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'span';
    return (
      <Comp
        ref={ref}
        className={cn(
          'inline-flex items-center justify-center rounded-full border-[1.5px] border-wz-ink/60 px-3 py-1 font-mono text-xs text-foreground',
          className,
        )}
        {...props}
      />
    );
  },
);
Chip.displayName = 'Chip';
