import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { formatDistanceToNowStrict } from 'date-fns';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Highlight } from '@/components/wigg2/Highlight';
import { SegmentedControl } from '@/components/wigg2/SegmentedControl';
import { usePageHeader } from '@/contexts/HeaderContext';
import { supabase } from '@/integrations/supabase/client';
import { fetchAnswerFeed, type FeedAnswer, type FeedMediaType } from '@/lib/api/services/answerFeed';

type Filter = 'all' | FeedMediaType;

const FILTERS: Array<{ value: Filter; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'movie', label: 'Movies' },
  { value: 'tv', label: 'TV' },
  { value: 'game', label: 'Games' },
  { value: 'book', label: 'Books' },
];

const TYPE_LABEL: Record<string, string> = {
  movie: 'Movie',
  tv: 'TV',
  game: 'Game',
  book: 'Book',
  anime: 'Anime',
  podcast: 'Podcast',
};

function AnswerCard({ item }: { item: FeedAnswer }) {
  const [showNote, setShowNote] = useState(false);
  const ago = Number.isNaN(Date.parse(item.createdAt))
    ? undefined
    : `${formatDistanceToNowStrict(new Date(item.createdAt))} ago`;
  const meta = [TYPE_LABEL[item.type] ?? item.type, item.username ? `@${item.username}` : undefined, ago]
    .filter(Boolean)
    .join(' · ');

  return (
    <li className="rounded-2xl border-2 border-wz-ink/15 bg-card p-4">
      <p className="font-mono text-2xs uppercase tracking-wider text-muted-foreground">{meta}</p>
      <h2 className="mt-1 font-display text-xl leading-tight text-foreground">
        {item.href ? (
          <Link
            to={item.href}
            className="rounded-sm underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {item.title}
          </Link>
        ) : (
          item.title
        )}
      </h2>
      <p className="mt-2 text-base font-medium text-foreground">
        {item.clicked ? <Highlight>{item.answer}</Highlight> : item.answer}
      </p>
      {item.note &&
        (item.spoiler && !showNote ? (
          <button
            type="button"
            onClick={() => setShowNote(true)}
            className="mt-2 inline-flex min-h-11 items-center rounded-lg px-1 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Show note (spoilers)
          </button>
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">{`“${item.note}”`}</p>
        ))}
    </li>
  );
}

/** The 2.0 feed: the newest answers on WIGG, each in words on its title's own scale. */
export default function FeedV2({ embedded = false }: { embedded?: boolean }) {
  const [filter, setFilter] = useState<Filter>('all');

  usePageHeader(
    { title: undefined, subtitle: undefined, showBackButton: true, showHomeButton: true },
    { enabled: !embedded },
  );

  const feedQuery = useQuery({
    queryKey: ['feed-v2', filter],
    queryFn: () => fetchAnswerFeed(filter === 'all' ? undefined : filter),
    staleTime: 1000 * 60,
  });
  const { refetch } = feedQuery;

  // New answers and ratings show up without a reload.
  useEffect(() => {
    const channel = supabase
      .channel('feed_v2')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'click_reports' }, () => void refetch())
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'wigg_points' }, () => void refetch())
      .subscribe();
    return () => {
      void channel.unsubscribe();
    };
  }, [refetch]);

  const items = feedQuery.data ?? [];

  return (
    <div className="container mx-auto max-w-2xl px-4 py-6 font-sans">
      {embedded ? (
        <h2 className="font-display text-3xl leading-tight text-foreground">What&apos;s clicking</h2>
      ) : (
        <h1 className="font-display text-4xl leading-tight text-foreground">What&apos;s clicking</h1>
      )}
      <p className="mt-1 text-sm text-muted-foreground">The latest answers from people on WIGG.</p>

      <SegmentedControl label="Show answers for" options={FILTERS} value={filter} onChange={setFilter} className="mt-5" />

      {feedQuery.isLoading ? (
        <div role="status" className="mt-6 space-y-3">
          <span className="sr-only">Loading the latest answers…</span>
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-24 w-full rounded-2xl" />
          ))}
        </div>
      ) : feedQuery.isError ? (
        <div role="alert" className="mt-6 rounded-2xl border border-border bg-card p-5">
          <p className="text-base text-foreground">We couldn&apos;t load the latest answers.</p>
          <p className="mt-1 text-sm text-muted-foreground">Check your connection and try again.</p>
          <Button type="button" variant="outline" className="mt-3 min-h-11" onClick={() => void refetch()}>
            Try again
          </Button>
        </div>
      ) : items.length === 0 ? (
        <div className="mt-6 rounded-2xl border-2 border-wz-ink/15 bg-card p-5">
          <p className="font-display text-2xl text-foreground">No answers yet</p>
          <p className="mt-1 text-sm text-muted-foreground">
            When people say when something clicked for them, it shows up here.
          </p>
        </div>
      ) : (
        <ol aria-label="Latest answers" className="mt-6 space-y-3">
          {items.map(item => (
            <AnswerCard key={item.id} item={item} />
          ))}
        </ol>
      )}
    </div>
  );
}
