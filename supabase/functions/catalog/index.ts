// Catalog lookups that browsers can't make directly: manga from MangaDex and podcasts from
// Apple's podcast directory. MangaDex asks apps to proxy its API (it sends no CORS headers)
// and not to hotlink its covers, so covers come through here too.
//
// MangaDex's API terms: free only for projects with no ads or paid services anywhere, and
// MangaDex must be credited. WIGG's pages credit it next to every manga.
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders: HeadersInit = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
};

const USER_AGENT = "WIGG/1.0 (+https://wigg.app)";
const MANGADEX_API = "https://api.mangadex.org";
const MANGADEX_COVERS = "https://uploads.mangadex.org/covers";
const ITUNES = "https://itunes.apple.com";
const TIMEOUT_MS = 8_000;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const COVER_FILE = /^[0-9a-f-]{36}\.(jpg|jpeg|png|gif|webp)$/i;

function json(body: unknown, status = 200, maxAge = 3600): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
      "Cache-Control": status === 200 ? `public, max-age=${maxAge}, s-maxage=${maxAge}` : "no-store",
    },
  });
}

async function getJson(url: string): Promise<unknown> {
  const response = await fetch(url, {
    headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`Upstream ${response.status}`);
  return response.json();
}

type Rec = Record<string, unknown>;
const rec = (value: unknown): Rec => (value && typeof value === "object" && !Array.isArray(value) ? (value as Rec) : {});
const str = (value: unknown): string | undefined => (typeof value === "string" && value ? value : undefined);

/** MangaDex gives titles by language; prefer English, then romanized Japanese, then any. */
function pickTitle(attributes: Rec): string {
  const title = rec(attributes.title);
  const alt = Array.isArray(attributes.altTitles) ? attributes.altTitles.map(rec) : [];
  const english = str(title.en) ?? alt.map((entry) => str(entry.en)).find(Boolean);
  return english ?? str(title["ja-ro"]) ?? (Object.values(title).map(str).find(Boolean) ?? "Untitled");
}

/**
 * MangaDex descriptions are Markdown, often with a "---" section of site notes and links after the
 * summary. Keep the summary as plain text.
 */
function plainDescription(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const summary = value.split(/\n\s*---/)[0] ?? value;
  const text = summary
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[*_]{1,3}([^*_]+)[*_]{1,3}/g, "$1")
    .replace(/\r/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return text ? text.slice(0, 1200) : undefined;
}

// MangaDex's "Doujinshi" format tag, which marks fan-made works.
const DOUJINSHI_TAG = "b13b2a48-c720-44a9-9c77-39c9979373fb";

/**
 * Search leaves out fan-made works (doujinshi). MangaDex drops the ones it has tagged; some are
 * only marked in the title, like "One Piece - Return to Innocence (Doujinshi)", so drop those too.
 */
function isFanWork(entry: Rec): boolean {
  const attributes = rec(entry.attributes);
  const tags = Array.isArray(attributes.tags) ? attributes.tags.map(rec) : [];
  const tagged = tags.some((tag) => tag.id === DOUJINSHI_TAG);
  return tagged || /\(doujinshi\)\s*$/i.test(pickTitle(attributes));
}

function mapManga(entry: Rec) {
  const id = str(entry.id) ?? "";
  const attributes = rec(entry.attributes);
  const relationships = Array.isArray(entry.relationships) ? entry.relationships.map(rec) : [];
  const cover = relationships.find((relation) => relation.type === "cover_art");
  const coverFile = str(rec(cover?.attributes).fileName);
  const authors = relationships
    .filter((relation) => relation.type === "author")
    .map((relation) => str(rec(relation.attributes).name))
    .filter(Boolean);
  const tags = (Array.isArray(attributes.tags) ? attributes.tags.map(rec) : [])
    .filter((tag) => rec(tag.attributes).group === "genre")
    .map((tag) => str(rec(rec(tag.attributes).name).en))
    .filter(Boolean)
    .slice(0, 3);
  const lastChapter = Number.parseFloat(str(attributes.lastChapter) ?? "");
  return {
    id,
    title: pickTitle(attributes),
    year: typeof attributes.year === "number" ? attributes.year : undefined,
    status: str(attributes.status),
    description: plainDescription(str(rec(attributes.description).en)),
    coverFile: coverFile && COVER_FILE.test(coverFile) ? coverFile : undefined,
    authors,
    genres: tags,
    lastChapter: Number.isFinite(lastChapter) ? lastChapter : undefined,
  };
}

function mapPodcast(entry: Rec) {
  return {
    id: String(entry.collectionId ?? ""),
    title: str(entry.collectionName) ?? str(entry.trackName) ?? "Untitled",
    publisher: str(entry.artistName),
    artwork: str(entry.artworkUrl600) ?? str(entry.artworkUrl100),
    genres: (Array.isArray(entry.genres) ? entry.genres.map(str).filter(Boolean) : [])
      .filter((genre) => genre !== "Podcasts")
      .slice(0, 3),
    episodeCount: typeof entry.trackCount === "number" ? entry.trackCount : undefined,
    latestEpisodeAt: str(entry.releaseDate),
    url: str(entry.collectionViewUrl),
  };
}

const MANGA_INCLUDES = "includes[]=cover_art&includes[]=author";
// Search leaves out erotica and pornographic titles (MangaDex includes them only when asked) and fan works.
const MANGA_SEARCH = `${MANGA_INCLUDES}&contentRating[]=safe&contentRating[]=suggestive&excludedTags[]=${DOUJINSHI_TAG}`;

async function route(path: string, params: URLSearchParams): Promise<Response> {
  // The path arrives as /catalog/... (or /functions/v1/catalog/... when called directly).
  const parts = path.split("/").filter(Boolean);
  const [kind, a, b] = parts.slice(parts.indexOf("catalog") + 1);

  if (kind === "manga" && a === "search") {
    const q = (params.get("q") ?? "").trim().slice(0, 120);
    if (!q) return json({ results: [] });
    const data = rec(
      await getJson(
        `${MANGADEX_API}/manga?title=${encodeURIComponent(q)}&limit=40&order[relevance]=desc&${MANGA_SEARCH}`,
      ),
    );
    // Ask for extra so 20 are left once fan works are dropped.
    const results = (Array.isArray(data.data) ? data.data : [])
      .map(rec)
      .filter((entry) => !isFanWork(entry))
      .slice(0, 20)
      .map(mapManga);
    return json({ results });
  }

  if (kind === "manga" && a && UUID.test(a)) {
    const data = rec(await getJson(`${MANGADEX_API}/manga/${a}?${MANGA_INCLUDES}`));
    return json({ manga: mapManga(rec(data.data)) });
  }

  if (kind === "manga-cover" && a && UUID.test(a) && b && COVER_FILE.test(b)) {
    const response = await fetch(`${MANGADEX_COVERS}/${a}/${b}.256.jpg`, {
      headers: { "User-Agent": USER_AGENT },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok || !response.body) return json({ error: "Cover not found" }, 404);
    return new Response(response.body, {
      headers: {
        ...corsHeaders,
        "Content-Type": response.headers.get("Content-Type") ?? "image/jpeg",
        "Cache-Control": "public, max-age=604800, s-maxage=604800",
      },
    });
  }

  if (kind === "podcasts" && a === "search") {
    const q = (params.get("q") ?? "").trim().slice(0, 120);
    if (!q) return json({ results: [] });
    const data = rec(
      await getJson(`${ITUNES}/search?media=podcast&entity=podcast&limit=20&term=${encodeURIComponent(q)}`),
    );
    const results = (Array.isArray(data.results) ? data.results : []).map((entry) => mapPodcast(rec(entry)));
    return json({ results });
  }

  if (kind === "podcasts" && a && /^\d{1,15}$/.test(a)) {
    const data = rec(await getJson(`${ITUNES}/lookup?entity=podcast&id=${a}`));
    const first = Array.isArray(data.results) ? rec(data.results[0]) : {};
    if (!first.collectionId) return json({ error: "Podcast not found" }, 404);
    return json({ podcast: mapPodcast(first) });
  }

  return json({ error: "Not found" }, 404);
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "GET") return json({ error: "Method not allowed" }, 405);
  const url = new URL(req.url);
  try {
    return await route(url.pathname, url.searchParams);
  } catch (error) {
    console.error("catalog", url.pathname, error instanceof Error ? error.message : error);
    return json({ error: "The catalog source didn't answer. Try again." }, 502);
  }
});
