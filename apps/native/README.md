# WIGG phone app (Expo)

The iPhone and Android app for WIGG. It uses the same Supabase project as wigg.app,
through the shared code in `packages/shared` (config, typed client, database types,
WIGG curve math and the 2.0 colors).

## Run it on your phone

1. `cd apps/native && npm install`
2. `cp .env.example .env` and fill in the same public values the website uses
   (`VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`). Never put a secret key here.
3. `npx expo start`, then scan the QR code with Expo Go (SDK 58) on the phone.

## Checks

- `npm run typecheck`
- `npm test` (Jest with jest-expo; the website's Vitest skips this folder)
- `npm run bundle:check` builds the iPhone and Android JavaScript with Metro, offline

CI runs all three in the "Phone app types, tests and bundle" job.

## How it fits together

- `src/app` holds the screens, with Expo Router. `(tabs)` uses the system's own tab bar (`expo-router/native-tabs`).
- `src/lib/supabase.ts` builds the client with `createWiggClient` and AsyncStorage.
- `metro.config.js` lets Metro read `packages/shared` but resolve every package from
  this folder's own `node_modules`, so the app never mixes in the website's copies.
- Anything in `packages/shared` must work on both platforms; its boundary test fails
  on imports from `src/` or browser-only globals.

Still to come: Google, GitHub and Sign in with Apple, the real Home, Search and title
screens, WIGG rating, account deletion and the Credits screen. The app ID (bundle
identifier) isn't set yet, because it can't be changed after the first store upload.
