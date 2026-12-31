export function formatT2G(pct?: number | null, runtime?: number, mediaType?: string): string {
  if (pct == null) return '';
  const pctLabel = `${pct.toFixed(0)}%`;
  if (!runtime || !mediaType) return pctLabel;

  const type = mediaType.toLowerCase();
  if (type === 'book' || type === 'manga') {
    const page = Math.round((pct / 100) * runtime);
    return `${pctLabel} (~page ${page})`;
  }
  // Assume runtime is minutes for movie/tv; for games runtime may be in minutes or hours
  let minutes = runtime;
  if (type === 'game' && runtime < 200) {
    // Heuristic: if games runtime is suspiciously low, treat as hours and convert to minutes
    minutes = runtime * 60;
  }
  const t2gMinutes = (pct / 100) * minutes;
  if (t2gMinutes < 60) return `${pctLabel} (~${Math.round(t2gMinutes)}m)`;
  const h = Math.floor(t2gMinutes / 60);
  const m = Math.round(t2gMinutes % 60);
  return `${pctLabel} (~${h}h${m ? ` ${m}m` : ''})`;
}


/** 155 -> "2h 35m", 120 -> "2h", 45 -> "45m". */
export function formatRuntime(minutes: number): string {
  const total = Math.max(0, Math.round(minutes));
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m}m`;
  return m ? `${h}h ${m}m` : `${h}h`;
}

/** 3600 -> "1h", 2160 -> "36m", 61200 -> "17h", 45 -> "45s". */
export function formatDuration(seconds: number): string {
  const total = Math.max(0, Math.round(seconds));
  if (total < 60) return `${total}s`;
  return formatRuntime(total / 60);
}

const RATING_WORDS = ['zzz', 'good', 'better', 'peak'] as const;
export type RatingWord = (typeof RATING_WORDS)[number];

/** The swipe ratings are saved as tags rating_0 to rating_3. */
export function ratingWordFromTags(tags: readonly string[]): RatingWord | undefined {
  for (const tag of tags) {
    const match = /^rating_([0-3])$/.exec(tag);
    if (match) return RATING_WORDS[Number(match[1])];
  }
  return undefined;
}

export function withoutRatingTags(tags: readonly string[]): string[] {
  return tags.filter((tag) => !/^rating_\d+$/.test(tag));
}

/**
 * The rating page fills the note with text like "Gets good at 1h 0m - Rating: 0"
 * when the person wrote nothing. That repeats the position and the rating, so
 * it isn't shown as their reason.
 */
export function isGeneratedNote(note: string | null | undefined): boolean {
  if (!note) return false;
  return /^(Gets good at|.+ \()\s*\d+h \d+m\)? - Rating: \d+$/.test(note.trim());
}
