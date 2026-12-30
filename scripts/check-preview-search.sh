#!/usr/bin/env bash
set -e
npm install --prefix .preview-browser --no-save --ignore-scripts --no-audit --no-fund @sparticuz/chromium@138.0.2
WIGG_CHROMIUM=$(cd .preview-browser && node --input-type=module -e "import chromium from '@sparticuz/chromium'; console.log(await chromium.executablePath())")
export WIGG_CHROMIUM
npx --no-install playwright test --config playwright.preview.config.ts
npm test -- src/components/layout/__tests__/GlobalHeader.search.test.tsx
