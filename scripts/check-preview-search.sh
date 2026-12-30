#!/usr/bin/env bash
set -e
npm install --prefix .preview-browser --no-save --ignore-scripts --no-audit --no-fund @sparticuz/chromium@138.0.2
WIGG_CHROMIUM=$(cd .preview-browser && node --input-type=module -e "import chromium from '@sparticuz/chromium'; console.log(await chromium.executablePath())")
# Vercel's Amazon Linux build image lacks Chromium's NSS runtime.
mkdir -p .preview-browser/runtime
node -e "require('fs').createReadStream('.preview-browser/node_modules/@sparticuz/chromium/bin/al2023.tar.br').pipe(require('zlib').createBrotliDecompress()).pipe(process.stdout)" | tar -xf - -C .preview-browser/runtime
export LD_LIBRARY_PATH="$PWD/.preview-browser/runtime/lib:${LD_LIBRARY_PATH:-/usr/lib64}"
export WIGG_CHROMIUM
status=0
npx --no-install playwright test --config playwright.preview.config.ts || status=1
npm test -- src/components/layout/__tests__/GlobalHeader.search.test.tsx || status=1
npm run lint -- --quiet > /tmp/wigg-lint.log 2>&1 || tail -5 /tmp/wigg-lint.log
exit "$status"
