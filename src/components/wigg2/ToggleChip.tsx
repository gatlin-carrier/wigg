import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const toggleChipVariants = cva(
  'rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
  {
    variants: {
      size: {
        md: 'min-h-11 border-2 border-wz-ink px-3 font-mono text-sm',
        sm: 'min-h-9 px-3.5 text-xs font-medium',
      },
      pressed: { true: '', false: '' },
    },
    compoundVariants: [
      { size: 'md', pressed: true, className: 'bg-wz-yellow text-wz-navy' },
      { size: 'md', pressed: false, className: 'bg-transparent text-foreground hover:bg-muted' },
      { size: 'sm', pressed: true, className: 'bg-wz-ink text-wz-navy' },
      { size: 'sm', pressed: false, className: 'text-muted-foreground hover:text-foreground' },
    ],
    defaultVariants: { size: 'md', pressed: false },
  },
);

export interface ToggleChipProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'aria-pressed'>,
    Omit<VariantProps<typeof toggleChipVariants>, 'pressed'> {
  pressed: boolean;
}

/** An on/off pill button (aria-pressed), such as "It never clicked" or a Story view. */
export const ToggleChip = forwardRef<HTMLButtonElement, ToggleChipProps>(
  ({ pressed, size, className, type = 'button', ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      aria-pressed={pressed}
      className={cn(toggleChipVariants({ size, pressed }), className)}
      {...props}
    />
  ),
);
ToggleChip.displayName = 'ToggleChip';
