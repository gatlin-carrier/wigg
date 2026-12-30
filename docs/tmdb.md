TMDB Integration
================

Setup
- Add your API key to Vercel environment variables (production) or local `.env` (development):

  # Server-side only (Vercel dashboard or Edge Functions)
  TMDB_API_KEY=your_tmdb_v3_api_key

- IMPORTANT: Do NOT use VITE_TMDB_API_KEY as it exposes the key to browsers
- All TMDB requests go through secure Edge Functions at `/functions/v1/tmdb/*`

Files
- Client: `src/integrations/tmdb/client.ts`
- Types: `src/integrations/tmdb/types.ts`
- Hooks: `src/integrations/tmdb/hooks.ts`
- Search UI: `src/components/tmdb/TmdbSearch.tsx`
- Demo page: `src/pages/TmdbDemo.tsx` (route: `/tmdb`)

Usage (Search)
```tsx
import { TmdbSearch } from '@/components/tmdb/TmdbSearch';

<TmdbSearch onSelect={(it) => console.log(it)} />
```

Notes
- This client always uses secure Edge Functions to protect your TMDB API key
- TMDB v3 API calls are proxied through `/functions/v1/tmdb/*` endpoints
- API keys are never exposed to the browser for maximum security


Saved copies
------------

When TMDB answers, the `tmdb` Edge Function also saves the answer in the `tmdb_saved_responses` table. When TMDB is down, too slow, rate-limited or rejects our key, the function returns the saved copy instead of the error.

- **Saved:** the first page of the trending, popular and anime lists, the genre lists, and movie and TV title pages.
- **Not saved:** searches, later pages, seasons and episodes. Searches would grow without limit and record what people type.
- **Limits:** copies last 30 days, with at most 1,000 title pages.
- **Access:** only the Edge Function can read or write the table. Visitors can't.
- **Not covered:** manga and webtoons. AniList's terms don't allow using its API for backup or data storage.

To check whether an answer is a saved copy, look for the `X-Wigg-Saved-At` header on `tmdb` requests in the browser's network tab.

Set up, in this order. Nothing in this repo deploys to Supabase, so merging does neither step:

1. In the Supabase dashboard, open **SQL Editor**, paste all of `supabase/migrations/20261228000000_add_tmdb_saved_responses.sql` and run it. It adds one table and one function and changes nothing that's already there. It's safe to run twice.
2. Deploy the function from the repo root:

   ```bash
   npx supabase login
   npx supabase functions deploy tmdb --project-ref anmadaditlpkedmaeibx
   ```

If the function is deployed before the table exists, live answers still work and only the saving fails.

The logic is in `supabase/functions/tmdb/savedCopies.ts`, with tests in `src/integrations/tmdb/__tests__/savedCopies.test.ts`.

Credit
------

TMDB's API terms require its logo and a set notice in a credits section. Both are in `src/components/layout/Credits.tsx`, which shows in the footer of the home page and the dashboard. Keep the logo smaller than WIGG's own name, and use only the logos on TMDB's [Logos & Attribution page](https://www.themoviedb.org/about/logos-attribution).
