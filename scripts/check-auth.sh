#!/usr/bin/env bash
set -e
npm install --prefix .preview-browser --no-save --ignore-scripts --no-audit --no-fund @sparticuz/chromium@138.0.2
WIGG_CHROMIUM=$(cd .preview-browser && node --input-type=module -e "import chromium from '@sparticuz/chromium'; console.log(await chromium.executablePath())")
# Vercel's Amazon Linux build image lacks Chromium's NSS runtime.
mkdir -p .preview-browser/runtime
node -e "require('fs').createReadStream('.preview-browser/node_modules/@sparticuz/chromium/bin/al2023.tar.br').pipe(require('zlib').createBrotliDecompress()).pipe(process.stdout)" | tar -xf - -C .preview-browser/runtime
export LD_LIBRARY_PATH="$PWD/.preview-browser/runtime/lib:${LD_LIBRARY_PATH:-/usr/lib64}"
export WIGG_CHROMIUM
npx --no-install playwright test --config playwright.preview.config.ts auth-return.spec.ts
npm run lint -- --quiet > /tmp/lint-errors || tail -6 /tmp/lint-errors
npx --no-install eslint --quiet src/hooks/useAuth.tsx tests/auth-return.spec.ts playwright.preview.config.ts
