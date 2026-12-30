import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { answerWithSavedCopy, savedCopyKey, type SavedCopyStore } from "./savedCopies.ts";

const corsHeaders: HeadersInit = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const TMDB_BASE = "https://api.themoviedb.org/3";
const TMDB_TIMEOUT_MS = 8_000;
const DB_TIMEOUT_MS = 3_000;
const MAX_COPY_AGE_MS = 30 * 24 * 60 * 60 * 1000;

declare const EdgeRuntime: { waitUntil(work: Promise<unknown>): void };

// Supabase's new secret key when the project has one, otherwise the old service role key.
function serverKey(): string {
  try {
    const keys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}");
    if (keys.default) return keys.default;
  } catch {
    // Fall back to the old key
  }
  return Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
}

// This key exists only on the server. Visitors have no access to this table.
function supabaseAdmin() {
  const url = Deno.env.get("SUPABASE_URL");
  const key = serverKey();
  if (!url || !key) throw new Error("Missing SUPABASE_URL or a server key");
  return createClient(url, key, { auth: { persistSession: false } });
}

const store: SavedCopyStore = {
  async load(id) {
    const { data, error } = await supabaseAdmin()
      .from("tmdb_saved_responses")
      .select("body, fetched_at")
      .eq("id", id)
      .gte("fetched_at", new Date(Date.now() - MAX_COPY_AGE_MS).toISOString())
      .abortSignal(AbortSignal.timeout(DB_TIMEOUT_MS))
      .maybeSingle();
    if (error) throw error;
    return data ? { body: data.body, fetchedAt: data.fetched_at } : null;
  },
  async save(key, body) {
    const { error } = await supabaseAdmin()
      .rpc("save_tmdb_response", { p_id: key.id, p_kind: key.kind, p_body: body })
      .abortSignal(AbortSignal.timeout(DB_TIMEOUT_MS));
    if (error) throw error;
  },
};

function isNumericId(s: string): boolean {
  return /^[0-9]+$/.test(s);
}

// Restrict which paths can be proxied
function isAllowedPath(path: string): boolean {
  const parts = path.split("/").filter(Boolean);
  if (parts.length === 0) return false;

  // search endpoints
  if (parts[0] === "search" && (parts[1] === "movie" || parts[1] === "multi" || parts[1] === "tv")) return true;

  // trending endpoints: trending/{movie|tv}/{day|week}
  if (parts[0] === "trending" && (parts[1] === "movie" || parts[1] === "tv") && (parts[2] === "day" || parts[2] === "week")) return true;

  // popular endpoints
  if (parts[0] === "movie" && parts[1] === "popular") return true;
  if (parts[0] === "tv" && parts[1] === "popular") return true;

  // details endpoints: movie/{id}, tv/{id}
  if (parts[0] === "movie" && parts[1] && isNumericId(parts[1]) && parts.length === 2) return true;
  if (parts[0] === "tv" && parts[1] && isNumericId(parts[1]) && parts.length === 2) return true;

  // TV season details: tv/{id}/season/{season_number}
  if (
    parts[0] === "tv" &&
    parts[1] && isNumericId(parts[1]) &&
    parts[2] === "season" &&
    parts[3] && isNumericId(parts[3]) &&
    parts.length === 4
  ) return true;

  // TV episode details: tv/{id}/season/{season_number}/episode/{episode_number}
  if (
    parts[0] === "tv" &&
    parts[1] && isNumericId(parts[1]) &&
    parts[2] === "season" &&
    parts[3] && isNumericId(parts[3]) &&
    parts[4] === "episode" &&
    parts[5] && isNumericId(parts[5]) &&
    parts.length === 6
  ) return true;

  // genre lists
  if (parts[0] === "genre" && (parts[1] === "movie" || parts[1] === "tv") && parts[2] === "list") return true;

  // discover (used for anime heuristic)
  if (parts[0] === "discover" && (parts[1] === "movie" || parts[1] === "tv")) return true;

  return false;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const url = new URL(req.url);
    // Allow both styles: /functions/v1/tmdb/<path> or ?path=<path>
    const pathname = url.pathname;
    const idx = pathname.indexOf("/tmdb");
    let path = "";
    if (idx >= 0) {
      path = pathname.slice(idx + "/tmdb".length);
    }
    if (path.startsWith("/")) path = path.slice(1);
    if (!path) {
      path = url.searchParams.get("path") ?? "";
    }

    if (!path || !isAllowedPath(path)) {
      return new Response(JSON.stringify({ error: "Invalid or unsupported TMDB path" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Pass on all original query params except our helper param 'path'
    const params = new URLSearchParams(url.search);
    params.delete("path");
    params.delete("api_key");

    const answer = await answerWithSavedCopy(
      savedCopyKey(path, params),
      () => {
        const apiKey = Deno.env.get("TMDB_API_KEY");
        if (!apiKey) return Promise.resolve(Response.json({ error: "TMDB_API_KEY not configured" }, { status: 500 }));

        const upstreamParams = new URLSearchParams(params);
        upstreamParams.set("api_key", apiKey);
        return fetch(`${TMDB_BASE}/${path}?${upstreamParams}`, { signal: AbortSignal.timeout(TMDB_TIMEOUT_MS) });
      },
      store,
      (work) => EdgeRuntime.waitUntil(work),
    );

    return new Response(answer.body, {
      status: answer.status,
      headers: {
        ...corsHeaders,
        "Content-Type": "application/json",
        // Shows in the browser's network tab when the answer is a saved copy
        ...(answer.savedAt ? { "X-Wigg-Saved-At": answer.savedAt } : {}),
      },
    });
  } catch (err) {
    console.error("tmdb proxy error", err);
    return new Response(JSON.stringify({ error: err instanceof Error ? err.message : "Unknown error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
