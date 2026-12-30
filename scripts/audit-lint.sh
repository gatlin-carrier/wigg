set -eu
test "$VERCEL_ENV" = preview
test "$VERCEL_GIT_COMMIT_REF" = codex/audit-search-lint-2327f21
./node_modules/.bin/eslint --quiet playwright.preview.config.ts src/components/layout/GlobalHeader.tsx src/components/layout/__tests__/GlobalHeader.search.test.tsx src/components/search/HeaderSearch.tsx src/pages/Search.tsx tests/game-search.spec.ts
npm run build
