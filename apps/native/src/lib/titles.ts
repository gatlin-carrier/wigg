import { fetchCommunityContributions } from '@shared/community/contributions';
import { loadTitleDetails, type TitleDetails, type TitleDetailsSources, type TitleKind } from '@shared/titles/titleDetails';
import { fetchTmdb } from '@shared/tmdb/fetchTmdb';
import { summarizeClicks, type ClickSummary } from '@shared/wigg/clickSummary';
import { supabase, supabaseConfig } from './supabase';

/** Enough ratings to read the shape, as wigg.app's 2.0 pages do. */
const RATINGS_TO_READ = 1000;

const sources: TitleDetailsSources = {
  tmdb: (path) => fetchTmdb(supabaseConfig, path, { language: 'en-US' }),
  game: async (id) => {
    const { data, error } = await supabase.functions.invoke('fetch-game-details', { body: { id: Number(id) } });
    if (error) throw error;
    if (!data) throw new Error('Game not found');
    return data;
  },
  book: async (workKey) => {
    const res = await fetch(`https://openlibrary.org${workKey}.json`);
    if (!res.ok) throw new Error(`OpenLibrary ${res.status}`);
    return res.json();
  },
};

export const loadTitle = (kind: TitleKind, id: string) => loadTitleDetails(sources, kind, id);

/** The same answer to "when does it get good?" as the title's page on wigg.app. */
export async function loadClickSummary(details: TitleDetails): Promise<ClickSummary> {
  const community = await fetchCommunityContributions(supabase, details.community, {
    limit: RATINGS_TO_READ,
    includeReports: true,
  });
  return summarizeClicks({
    scale: details.kind,
    points: community.points,
    pointCount: community.count,
    reports: community.reports ?? [],
  });
}
