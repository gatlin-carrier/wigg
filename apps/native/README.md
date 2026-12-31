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

Built so far: sign-in (Apple on iPhone, Google, GitHub, and email), the 2.0 Home (question, search box, category shortcuts),
Search (games, TV, movies and books, ranked together by the same shared code as
wigg.app's 2.0 search), title pages (when it gets good first, with the seven ranges,
then what it is; the same answer as the title's page on wigg.app), rating ("When did
it click for you?", saved to the same tables as wigg.app's 2.0 rating) and Profile
with sign-out and credits.

Still to come: account deletion and the TMDB logo on the credits.
The app ID (bundle identifier) is proposed as `app.wigg` in `app.json` (the reverse
of wigg.app, like Tomestead's `app.tomestead`). It can't be changed after the first
TestFlight upload, so confirm it before the first build.

## Sign-in setup

Google and GitHub use the same Supabase providers as wigg.app. Supabase sends the
person back to the app's own link, so that link has to be on Supabase's list:

1. Supabase dashboard → Authentication → URL Configuration → Redirect URLs: add
   `wigg://auth-callback`. While testing in Expo Go, also add `exp://**` (Expo Go's
   links start with `exp://`).

Sign in with Apple (Apple requires it on iPhone because Google and GitHub are offered):

1. Apple Developer (needs the paid Apple Developer Program): on the app's App ID, turn
   on the Sign in with Apple capability. The App ID is the bundle identifier, which
   isn't set in `app.json` yet.
2. Supabase dashboard → Authentication → Sign In / Providers → Apple: turn it on and put
   the bundle identifier in Client IDs. Signing in from the app itself needs no secret key.
   For testing in Expo Go, also add `host.exp.Exponent`.

The app hides Apple's button where Apple doesn't offer it, such as Android.

## TestFlight

`.github/workflows/testflight.yml` ("Phone app to TestFlight") builds on Expo's
servers and submits to TestFlight, like Tomestead's TestFlight Deploy. Before it
builds, it stops unless `eas account:usage` shows the Free plan, iOS builds left
this month (15, shared with Tomestead) and a $0 bill (`scripts/expoFreePlan.mjs`).
It runs on GitHub's Linux runner, free for a public repo. It doesn't use a
self-hosted Mac: WIGG's repo is public, so anyone's pull request could run code on it.

GitHub shows the Actions tab's Run workflow button only once this file is on `main`.
Then start it on `main`, or on `claude/phone-test` to try changes
before they merge (Tomestead's phone test branch works the same way), or push a
tag like `testflight-2027-01-02` on one of those branches.

One-time setup before the first build:

1. Confirm the app ID (`app.wigg` now) in `app.json`.
2. In this folder, run `npx eas-cli@28.5.0 init` signed in as `gcarrier`. It makes the
   Expo project and writes `extra.eas.projectId` into `app.json`: commit that.
3. In App Store Connect, make the app (New App, bundle ID from step 1, name WIGG).
   Register the bundle ID with Sign in with Apple turned on, under
   Certificates, Identifiers & Profiles, if App Store Connect doesn't offer it yet.
4. Run `npx eas-cli@28.5.0 credentials` here once: iOS, production, let Expo make the
   signing files, then add the App Store Connect API key Tomestead already uses
   (or a new one with the App Manager role).
5. In the repo's Settings > Secrets and variables > Actions, add `EXPO_TOKEN`
   (an access token from expo.dev/settings/access-tokens; Tomestead's works).

The first build may need to run by hand (`npx eas-cli@28.5.0 build --platform ios
--profile production` here) so Expo can set up the Sign in with Apple capability.
