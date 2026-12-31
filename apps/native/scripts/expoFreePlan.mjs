// What `eas account:usage --json` must show before an iOS build may start:
// the Free plan (which has no overage charges), iOS builds left this month,
// no paid add-ons and a $0 estimated bill. The same rule Tomestead's TestFlight
// Deploy uses; the 15 free iOS builds a month are shared between the two apps.
export function expoFreePlanProblems(usage) {
  const { account, builds, billing } = usage ?? {};
  const { used, limit } = builds?.ios?.plan ?? {};
  const problems = [];
  if (account?.plan !== 'Free') problems.push(`the plan is "${account?.plan}", not Free`);
  // The CLI also prints "Free" when it can't see a plan, but then has no limit.
  if (!(limit > 0)) problems.push('the number of included iOS builds is unknown');
  else if (!(used < limit)) problems.push(`all ${limit} included iOS builds are used`);
  if (!Array.isArray(billing?.addons) || billing.addons.length) problems.push('the plan has paid add-ons, or they are unknown');
  if (billing?.estimated?.totalCents !== 0) problems.push('the estimated bill is not $0');
  return { problems, used, limit };
}
