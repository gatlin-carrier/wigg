import type { FormEvent, ReactNode, Ref } from 'react';
import { Search as SearchIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/** The 2.0 title search: one outlined field with a yellow Search button, used on home and on results. */
export function SearchBox({
  id,
  value,
  onChange,
  onSubmit,
  placeholder = 'Search titles…',
  autoFocus,
  inputRef,
  hint,
  className,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  placeholder?: string;
  autoFocus?: boolean;
  inputRef?: Ref<HTMLInputElement>;
  /** Shown at the end of the empty field, such as a keyboard shortcut. */
  hint?: ReactNode;
  className?: string;
}) {
  return (
    <form
      role="search"
      aria-label="Title search"
      onSubmit={onSubmit}
      className={cn(
        'flex w-full items-center gap-1 rounded-2xl border-2 border-wz-ink bg-wz-field p-1.5 shadow-pop transition-colors focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 focus-within:ring-offset-background',
        className,
      )}
    >
      <SearchIcon className="ml-3 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
      <label htmlFor={id} className="sr-only">
        Search for a title
      </label>
      <input
        ref={inputRef}
        id={id}
        type="search"
        value={value}
        onChange={event => onChange(event.target.value)}
        placeholder={placeholder}
        enterKeyHint="search"
        autoFocus={autoFocus}
        className="h-11 min-w-0 flex-1 rounded-lg bg-transparent px-3 text-base text-foreground placeholder:text-muted-foreground focus-visible:outline-none sm:h-12 [&::-webkit-search-cancel-button]:hidden"
      />
      {!value && hint}
      <Button type="submit" variant="cta" className="h-11 min-h-11 shrink-0 rounded-xl px-4 text-sm sm:px-6">
        Search
      </Button>
    </form>
  );
}
