set -eu
test "$VERCEL_ENV" = preview
timeout 240 npm test -- --maxWorkers=2 --minWorkers=1
npm run build
