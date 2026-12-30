set -eu
test "$VERCEL_ENV" = preview
npm run typecheck
npm test -- navigation.test HeaderContext.embedded Dashboard.tabs Auth.return authReturn.test MediaTile.auth MediaTile.empty-pacing WiggPointCard.display MediaDetails.display AddWigg.saved AddWigg.rating
npm run build
