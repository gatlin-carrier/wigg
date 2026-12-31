// Usage: node scripts/check-expo-free.mjs usage.json
// Stops the TestFlight workflow before anything is built unless Expo shows the
// build can't be charged. See expoFreePlan.mjs for the rule.
import { readFileSync } from 'node:fs';
import { expoFreePlanProblems } from './expoFreePlan.mjs';

const { problems, used, limit } = expoFreePlanProblems(JSON.parse(readFileSync(process.argv[2], 'utf8')));
if (problems.length) {
  console.error(`::error title=Stopped before building::Nothing was built or charged: ${problems.join('; ')}.`);
  process.exit(1);
}
console.log(`Expo Free plan, ${used} of ${limit} iOS builds used. This build can't be charged.`);
