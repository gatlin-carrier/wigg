// Keeps the last good TMDB answer, and hands it back when TMDB can't answer.
// No Deno or Supabase imports in here, so Vitest can run it.

export type SavedCopyKey = { id: string; kind: "list" | "title" };

export interface SavedCopyStore {
  load(id: string): Promise<{ body: unknown; fetchedAt: string } | null>;
  save(key: SavedCopyKey, body: unknown): Promise<void>;
}

export type TmdbAnswer = { status: number; body: string; savedAt?: string };

// The exact values the app sends. Anyone can call this function, so saving whatever
// a visitor puts in the URL would let them fill the table.
const SAVED_PARAMS: Record<string, string[]> = {
  page: ["1"],
  language: ["en-US", "ja-JP"],
  include_adult: ["false"],
  sort_by: ["popularity.desc"],
  with_genres: ["16"],
  with_original_language: ["ja"],
};

const LIST_PATH = /^(trending\/(movie|tv)\/(day|week)|(movie|tv)\/popular|genre\/(movie|tv)\/list|discover\/(movie|tv))$/;
const TITLE_PATH = /^(movie|tv)\/[1-9]\d{0,9}$/;

/**
 * Names the saved copy for a request, or returns null when it shouldn't be saved.
 * Searches are never saved: they'd grow without limit and record what people type.
 */
export function savedCopyKey(path: string, params: URLSearchParams): SavedCopyKey | null {
  const kind = LIST_PATH.test(path) ? "list" : TITLE_PATH.test(path) ? "title" : null;
  if (!kind) return null;

  const names = [...params.keys()];
  if (new Set(names).size !== names.length) return null;
  if (names.some((name) => !SAVED_PARAMS[name]?.includes(params.get(name) ?? ""))) return null;

  const query = names.sort().map((name) => `${name}=${params.get(name)}`).join("&");
  return { id: query ? `${path}?${query}` : path, kind };
}

/** A failure on TMDB's side or with our key. Other errors, like 404, are real answers. */
function isOutage(status: number): boolean {
  return status === 401 || status === 403 || status === 429 || status >= 500;
}

function parseJson(text: string): any {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

/** TMDB can answer 200 with an empty list. Saving that would replace a useful copy. */
function isWorthSaving(kind: SavedCopyKey["kind"], body: any): boolean {
  if (kind === "title") return typeof body?.id === "number";
  return body?.results?.length > 0 || body?.genres?.length > 0;
}

export async function answerWithSavedCopy(
  key: SavedCopyKey | null,
  fetchTmdb: () => Promise<Response>,
  store: SavedCopyStore,
  runInBackground: (work: Promise<void>) => void,
): Promise<TmdbAnswer> {
  let failure: TmdbAnswer;

  try {
    const res = await fetchTmdb();
    const text = await res.text();
    const body = parseJson(text);

    if (res.ok && body !== undefined) {
      if (key && isWorthSaving(key.kind, body)) {
        // Visitors shouldn't wait for the save, or lose a good answer because it failed
        runInBackground(
          store.save(key, body).catch((err) => console.error("could not save TMDB copy", key.id, err)),
        );
      }
      return { status: res.status, body: text };
    }
    if (!res.ok && !isOutage(res.status)) return { status: res.status, body: text };

    failure = res.ok
      ? { status: 502, body: JSON.stringify({ error: "TMDB sent an unreadable answer" }) }
      : { status: res.status, body: text };
  } catch (err) {
    // Don't log or return err.message: Deno puts the request URL, with our API key, in it
    console.error("tmdb request failed", err instanceof Error ? err.name : "unknown error");
    failure = { status: 502, body: JSON.stringify({ error: "Could not reach TMDB" }) };
  }

  if (!key) return failure;

  try {
    const saved = await store.load(key.id);
    if (!saved) return failure;
    return { status: 200, body: JSON.stringify(saved.body), savedAt: saved.fetchedAt };
  } catch (err) {
    console.error("could not load TMDB copy", key.id, err);
    return failure;
  }
}
