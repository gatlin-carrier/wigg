set -eu
test "$VERCEL_ENV" = preview
test "$VERCEL_GIT_COMMIT_REF" = codex/audit-search-lint-2327f21
root=$PWD
audit=$(mktemp -d)
for rev in 377014b31f159be529103b9778ba80286742dcee 2327f21c60596c71d6d0cab430840287b302a006; do
  mkdir "$audit/$rev"
  git archive "$rev" > "$audit/tree.tar"
  tar -xf "$audit/tree.tar" -C "$audit/$rev"
  ln -s "$root/node_modules" "$audit/$rev/node_modules"
  (cd "$audit/$rev" && (npm run lint -- --quiet --format json --output-file "$audit/$rev.json" || test $? = 1))
done
node --input-type=module - "$audit" <<'JS'
import fs from "node:fs";
import assert from "node:assert/strict";
function errors(rev){
 const root=process.argv[2]+"/"+rev;
 const report=JSON.parse(fs.readFileSync(root+".json","utf8"));
 assert(report.length>100);
 return report.flatMap(f=>f.messages.filter(m=>m.severity===2).map(m=>JSON.stringify([f.filePath.slice(root.length+1),m.ruleId,m.message,m.column,f.source?.split("\n")[m.line-1]?.trim()]))).sort()
}
const base=errors("377014b31f159be529103b9778ba80286742dcee"), head=errors("2327f21c60596c71d6d0cab430840287b302a006");
console.log("Lint errors",base.length,head.length);
assert.equal(head.length,129);
assert.deepEqual(base,head);
JS
npm run build
