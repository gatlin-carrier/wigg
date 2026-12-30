import { useState, type ComponentPropsWithoutRef } from 'react';
import { ImageOff } from 'lucide-react';
import { cn } from '@/lib/utils';

interface CoverImageProps extends Omit<ComponentPropsWithoutRef<'img'>, 'src' | 'alt' | 'onError'> {
  src?: string | null;
  alt: string;
}

/** Some feeds list covers as http, which browsers report as mixed content on our https pages */
function withHttps(url: string) {
  return url.replace(/^http:\/\//i, 'https://');
}

/**
 * A cover from an outside host. If there is none, or it can't be loaded, a placeholder
 * takes its place at the same size, so the size has to come from `className`.
 */
export function CoverImage({ src, alt, className, onClick, ...imgProps }: CoverImageProps) {
  // Keeping the address, not a flag, means a new src gets its own try
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  if (!src || failedSrc === src) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={cn('flex items-center justify-center bg-muted text-muted-foreground', className)}
      >
        <ImageOff className="h-auto w-1/4" aria-hidden="true" />
      </div>
    );
  }

  return (
    <img
      {...imgProps}
      src={withHttps(src)}
      alt={alt}
      className={cn(onClick && 'cursor-pointer', className)}
      onClick={onClick}
      onError={() => setFailedSrc(src)}
    />
  );
}
