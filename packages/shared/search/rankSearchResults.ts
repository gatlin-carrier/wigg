export type SearchResultType = 'game' | 'tv' | 'movie' | 'book' | 'manga' | 'podcast';

export const TYPE_LABELS: Record<SearchResultType, string> = {
  game: 'Game',
  tv: 'TV',
  movie: 'Movie',
  book: 'Book',
  manga: 'Manga',
  podcast: 'Podcast',
};

export interface SearchResultItem {
  id: string;
  title: string;
  type: SearchResultType;
  providerLabel: string;
  url: string;
  imageUrl?: string;
  year?: number | string;
  popularity: number;
}

const STOP_WORDS = new Set(['the', 'a', 'an', 'of', 'and', 'in', 'on', 'at', 'to', 'for']);

export function normalizeTitle(value: string): string {
  return value
    .normalize('NFD')
    .replace(/(\p{Script=Latin})\p{M}+/gu, '$1')
    .normalize('NFC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\p{M}]+/gu, ' ')
    .trim();
}

function contentTokens(normalized: string): string[] {
  return normalized.split(' ').filter((token) => token && !STOP_WORDS.has(token));
}

function editDistanceAtMost(a: string, b: string, maxDistance: number): number | null {
  if (Math.abs(a.length - b.length) > maxDistance) return null;
  const rows = a.length + 1;
  const cols = b.length + 1;
  let prev = Array.from({ length: cols }, (_, j) => j);
  let curr = new Array<number>(cols);

  for (let i = 1; i < rows; i++) {
    curr[0] = i;
    let rowMin = curr[0];
    for (let j = 1; j < cols; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
      if (curr[j] < rowMin) rowMin = curr[j];
    }
    if (rowMin > maxDistance) return null;
    [prev, curr] = [curr, prev];
  }

  return prev[cols - 1] <= maxDistance ? prev[cols - 1] : null;
}

export function isCloseGameTitle(query: string, title: string): boolean {
  const normalized = normalizeTitle(query);
  return normalized.length >= 6 && normalized.length <= 100 &&
    editDistanceAtMost(normalized, normalizeTitle(title), 2) !== null;
}

export function scoreTitleMatch(query: string, title: string): number {
  const nq = normalizeTitle(query);
  const nt = normalizeTitle(title);
  if (!nq || !nt) return 0;
  if (nt === nq) return 1000;

  if (nt.startsWith(`${nq} `)) {
    const suffix = nt.slice(nq.length + 1);
    const suffixWords = suffix.split(' ').filter(Boolean).length;
    return Math.max(120, 560 - suffixWords * 35);
  }

  if (nq.startsWith(`${nt} `)) {
    const coverage = nt.length / nq.length;
    return Math.round(480 + coverage * 400);
  }

  if (nq.length >= 5 && nq.length <= 256) {
    const distance = editDistanceAtMost(nq, nt, 2);
    if (distance !== null) return 480 - distance * 40;
  }

  const qTokens = contentTokens(nq);
  const tTokens = new Set(contentTokens(nt));
  const overlap = qTokens.filter((token) => tTokens.has(token)).length;
  if (overlap > 0 && qTokens.length > 0) {
    const ratio = overlap / qTokens.length;
    return Math.round(ratio * 350);
  }

  return 0;
}

export function rankSearchResults(items: SearchResultItem[], query: string): SearchResultItem[] {
  const byUrl = new Map<string, { item: SearchResultItem; score: number }>();

  for (const item of items) {
    if (!item.url) continue;
    const baseScore = scoreTitleMatch(query, item.title);
    if (baseScore <= 0) continue;
    const popularityBonus = Math.min(Math.max(item.popularity, 0), 100) * 0.15;
    // Prefer games only for equally exact titles. Popularity still orders games.
    const exactGameBonus = baseScore === 1000 && item.type === 'game' ? 16 : 0;
    const score = baseScore + exactGameBonus + popularityBonus;
    const existing = byUrl.get(item.url);
    if (!existing || score > existing.score) {
      byUrl.set(item.url, { item, score });
    }
  }

  return [...byUrl.values()]
    .sort((a, b) => b.score - a.score || a.item.title.localeCompare(b.item.title))
    .map((entry) => entry.item);
}
