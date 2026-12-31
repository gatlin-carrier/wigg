// Open Library book search, shared by the website and the phone app.
// Open Library needs no key, so both call it straight from the device.

const OL_BASE = 'https://openlibrary.org';

export type OLWork = {
  key: string; // e.g., "/works/OL12345W"
  title: string;
  cover_i?: number;
  first_publish_year?: number;
  author_name?: string[];
  subject?: string[];
};

export type TrendingBook = {
  id: string;
  title: string;
  cover_url?: string;
  author?: string;
  year?: number;
  genre?: string;
};

export function getCoverUrl(coverId?: number, size: 'S' | 'M' | 'L' = 'M') {
  if (!coverId) return undefined;
  return `https://covers.openlibrary.org/b/id/${coverId}-${size}.jpg`;
}

export function normalizeWork(w: OLWork): TrendingBook {
  return {
    id: w.key,
    title: w.title,
    cover_url: getCoverUrl(w.cover_i, 'L'),
    author: (w.author_name && w.author_name[0]) || undefined,
    year: w.first_publish_year,
    genre: (w.subject && w.subject[0]) || undefined,
  };
}

export async function searchBooks(query: string, limit = 10): Promise<TrendingBook[]> {
  const params = new URLSearchParams({ q: query, limit: String(limit) });
  const res = await fetch(`${OL_BASE}/search.json?${params.toString()}`);
  if (!res.ok) throw new Error(`OpenLibrary ${res.status}`);
  const data = (await res.json()) as { docs?: OLWork[] };
  return (data.docs || []).map((d) =>
    normalizeWork({
      key: d.key,
      title: d.title,
      cover_i: d.cover_i,
      first_publish_year: d.first_publish_year,
      author_name: d.author_name,
      subject: d.subject,
    })
  );
}
