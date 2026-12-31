import { useState } from 'react';
import { Link } from 'react-router-dom';
import { formatDistanceToNowStrict } from 'date-fns';
import { Highlight } from '@/components/wigg2/Highlight';
import type { FeedAnswer } from '@/lib/api/services/answerFeed';

const TYPE_LABEL: Record<string, string> = {
  movie: 'Movie',
  tv: 'TV',
  game: 'Game',
  book: 'Book',
  anime: 'Anime',
  podcast: 'Podcast',
};

/** One answer in a list: who, what, when, and the answer in words. */
export function AnswerCard({ item, showUser = true }: { item: FeedAnswer; showUser?: boolean }) {
  const [showNote, setShowNote] = useState(false);
  const ago = Number.isNaN(Date.parse(item.createdAt))
    ? undefined
    : `${formatDistanceToNowStrict(new Date(item.createdAt))} ago`;
  const meta = [TYPE_LABEL[item.type] ?? item.type, showUser && item.username ? `@${item.username}` : undefined, ago]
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
