set -eu
test "$VERCEL_ENV" = preview
if git grep -iE 'storybook|chromatic' -- '*.ts' '*.tsx' '*.json' '*.js' '*.yml' '*.yaml' ':!apps/wigg-admin/.next/**'; then exit 1; fi
npm run lint -- --quiet -f json -o /tmp/errors.json || test $? = 1
node -e 'const r=require("/tmp/errors.json"); const n=r.reduce((s,f)=>s+f.errorCount,0); console.log(n); if(n!==108||r.some(f=>f.messages.some(m=>m.ruleId==="storybook/no-renderer-packages")))process.exit(1)'
npm test -- src/components/layout/__tests__/GlobalHeader.search.test.tsx
npm run build
