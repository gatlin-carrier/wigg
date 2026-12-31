import { test } from 'node:test';
import assert from 'node:assert/strict';
import { expoFreePlanProblems } from './expoFreePlan.mjs';

const free = (overrides = {}) => ({
  account: { plan: 'Free' },
  builds: { ios: { plan: { used: 10, limit: 15 } } },
  billing: { addons: [], estimated: { totalCents: 0 } },
  ...overrides,
});

test('lets a build start on the Free plan with builds left and a $0 bill', () => {
  assert.deepEqual(expoFreePlanProblems(free()).problems, []);
});

test('stops when every free iOS build this month is used (shared with Tomestead)', () => {
  const { problems } = expoFreePlanProblems(free({ builds: { ios: { plan: { used: 15, limit: 15 } } } }));
  assert.deepEqual(problems, ['all 15 included iOS builds are used']);
});

test('stops on a paid plan, a paid add-on or a bill above $0', () => {
  const { problems } = expoFreePlanProblems(
    free({ account: { plan: 'Starter' }, billing: { addons: [{ name: 'extra' }], estimated: { totalCents: 100 } } })
  );
  assert.equal(problems.length, 3);
});

test("stops when Expo doesn't say how many builds are included", () => {
  const { problems } = expoFreePlanProblems(free({ builds: {} }));
  assert.deepEqual(problems, ['the number of included iOS builds is unknown']);
});
