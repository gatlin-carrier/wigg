/**
 * Where to go after signing in, and with what router state.
 *
 * Pages that need an account send people to /auth with `returnTo` in the
 * address and the page's router state (for example the title being rated) in
 * `state.returnState`. Email sign-in reads both straight away. OAuth leaves
 * the site, so the same pair is kept in sessionStorage and picked up by
 * <ReturnAfterSignIn /> once the session exists.
 */

export const PENDING_RETURN_KEY = 'wigg:return-after-sign-in';
const PENDING_RETURN_MAX_AGE_MS = 10 * 60 * 1000;

export interface PendingReturn {
  path: string;
  state?: unknown;
}

/** Only same-site paths: "/x" yes, "//evil.com" or "https://…" no. */
export function safeReturnPath(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  if (!value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) return null;
  if (value === '/auth' || value.startsWith('/auth?') || value.startsWith('/auth/')) return null;
  return value;
}

export function buildSignInPath(returnTo: string, message?: string): string {
  const params = new URLSearchParams();
  if (message) params.set('message', message);
  const safe = safeReturnPath(returnTo);
  if (safe) params.set('returnTo', safe);
  const query = params.toString();
  return query ? `/auth?${query}` : '/auth';
}

export function readReturnState(locationState: unknown): unknown {
  if (locationState && typeof locationState === 'object' && 'returnState' in locationState) {
    return (locationState as { returnState?: unknown }).returnState;
  }
  return undefined;
}

export function savePendingReturn(pending: PendingReturn, now = Date.now()): void {
  const path = safeReturnPath(pending.path);
  if (!path) return;
  try {
    sessionStorage.setItem(PENDING_RETURN_KEY, JSON.stringify({ path, state: pending.state, savedAt: now }));
  } catch {
    // Private mode or a state that can't be stored: fall back to the dashboard.
  }
}

export function clearPendingReturn(): void {
  try {
    sessionStorage.removeItem(PENDING_RETURN_KEY);
  } catch {
    // ignore
  }
}

/** Reads and removes the saved return, if it is recent and points inside WIGG. */
export function takePendingReturn(now = Date.now()): PendingReturn | null {
  let raw: string | null = null;
  try {
    raw = sessionStorage.getItem(PENDING_RETURN_KEY);
  } catch {
    return null;
  }
  if (!raw) return null;
  clearPendingReturn();
  try {
    const parsed = JSON.parse(raw) as { path?: unknown; state?: unknown; savedAt?: unknown };
    const path = safeReturnPath(parsed.path);
    const savedAt = typeof parsed.savedAt === 'number' ? parsed.savedAt : 0;
    if (!path || now - savedAt > PENDING_RETURN_MAX_AGE_MS) return null;
    return { path, state: parsed.state };
  } catch {
    return null;
  }
}
