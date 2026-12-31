/** The Supabase project that hosts WIGG's tmdb function. */
export interface TmdbFunctionConfig {
  url: string;
  anonKey: string;
}

/**
 * Calls TMDB through WIGG's tmdb Supabase function, which holds the TMDB key
 * server-side. Used by the website and the phone app.
 */
export async function fetchTmdb<T>(
  config: TmdbFunctionConfig,
  path: string,
  params: Record<string, string | number | boolean | undefined | null> = {}
): Promise<T> {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') query.set(key, String(value));
  }
  const qs = query.toString();

  const headers: Record<string, string> = config.anonKey
    ? { apikey: config.anonKey, Authorization: `Bearer ${config.anonKey}` }
    : {};

  const baseUrl = config.url.replace(/\/$/, '');
  const res = await fetch(`${baseUrl}/functions/v1/tmdb${path}${qs ? `?${qs}` : ''}`, { headers });
  if (!res.ok) {
    const errorBody = await res.text();
    throw new Error(`TMDB ${res.status}: ${errorBody}`);
  }
  return res.json() as Promise<T>;
}
