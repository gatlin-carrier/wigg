import type { SavedRating } from '@/lib/wigg/savedRatings';

interface SavedRatingsProps {
  ratings: SavedRating[];
  failedToLoad: boolean;
}

export function SavedRatings({ ratings, failedToLoad }: SavedRatingsProps) {
  if (failedToLoad) {
    return <p className="text-center text-sm text-muted-foreground">Couldn't load your saved ratings.</p>;
  }
  if (ratings.length === 0) return null;

  return (
    <section className="space-y-2">
      <h2 id="saved-ratings-heading" className="text-sm font-medium">
        Your ratings
      </h2>
      <ul aria-labelledby="saved-ratings-heading" className="flex max-h-32 flex-wrap gap-2 overflow-y-auto">
        {ratings.map((rating) => (
          <li key={rating.id} className="rounded-full border px-3 py-1 text-xs">
            {rating.label}
          </li>
        ))}
      </ul>
    </section>
  );
}
