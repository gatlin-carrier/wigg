import { Suspense, type ReactNode } from 'react';
import * as Sentry from '@sentry/react';
import { QueryErrorResetBoundary } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { MediaTileSkeletonRow } from '@/components/media/MediaTileSkeleton';

interface MediaRowBoundaryProps {
  title: string;
  children: ReactNode;
}

/**
 * Isolates one media row. Rows fetch with suspense queries, which throw when a
 * request fails, so without a boundary here one failing API unmounts the whole app.
 */
export function MediaRowBoundary({ title, children }: MediaRowBoundaryProps) {
  return (
    <QueryErrorResetBoundary>
      {({ reset }) => (
        <Sentry.ErrorBoundary
          onReset={reset}
          fallback={({ resetError }) => (
            <div className="space-y-3">
              <h3 className="text-xl font-semibold">{title}</h3>
              <div className="flex flex-col items-center gap-3 rounded-xl border border-border/50 bg-card/80 p-6 text-center">
                <p className="text-sm text-muted-foreground">We couldn't load this section right now.</p>
                <Button variant="outline" size="sm" onClick={resetError} aria-label={`Try again: ${title}`}>
                  Try again
                </Button>
              </div>
            </div>
          )}
        >
          <Suspense
            fallback={(
              <div className="space-y-3">
                <h3 className="text-xl font-semibold">{title}</h3>
                <div className="overflow-hidden">
                  <MediaTileSkeletonRow containerClassName="flex gap-3" />
                </div>
              </div>
            )}
          >
            {children}
          </Suspense>
        </Sentry.ErrorBoundary>
      )}
    </QueryErrorResetBoundary>
  );
}
