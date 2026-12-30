set -eu
test "$VERCEL_ENV" = preview
./node_modules/.bin/tsc --noEmit --project tsconfig.app.json
npm run build
