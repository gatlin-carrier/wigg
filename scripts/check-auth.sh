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
npm run typecheck
VERCEL_ENV=test VITE_VERCEL_ENV=test VITE_SUPABASE_FORCE_PREVIEW=false VITE_SUPABASE_URL=https://test.supabase.co VITE_SUPABASE_URL_PREVIEW=https://test.supabase.co npm test -- navigation.test HeaderContext.embedded Dashboard.tabs Auth.return authReturn.test MediaTile.auth MediaTile.empty-pacing WiggPointCard.display MediaDetails.display AddWigg.saved AddWigg.rating
