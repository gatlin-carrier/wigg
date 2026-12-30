set -eu
test "$VERCEL_ENV" = preview
npm run typecheck
VERCEL_ENV=test VITE_VERCEL_ENV=test VITE_SUPABASE_FORCE_PREVIEW=false VITE_SUPABASE_URL=https://test.supabase.co VITE_SUPABASE_URL_PREVIEW=https://test.supabase.co npm test -- navigation.test HeaderContext.embedded Dashboard.tabs Auth.return authReturn.test MediaTile.auth MediaTile.empty-pacing WiggPointCard.display MediaDetails.display AddWigg.saved AddWigg.rating
npm run build
