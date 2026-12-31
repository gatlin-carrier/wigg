import type { InputHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

/** A labeled 2.0 text field: outlined, on the field color, with the label above it. */
export function TextField({
  id,
  label,
  className,
  ...inputProps
}: { id: string; label: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className={className}>
      <label htmlFor={id} className="text-sm font-medium text-foreground">
        {label}
      </label>
      <input
        id={id}
        {...inputProps}
        className="mt-1.5 h-12 w-full rounded-xl border-2 border-wz-ink bg-wz-field px-3 text-base text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
      />
    </div>
  );
}
