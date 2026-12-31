interface FeatureFlagConfig {
  defaultValue?: boolean;
  search?: string;
}

/**
 * Flags a link can turn on or off for good in this browser: `?ff=wigg-2-0` keeps the
 * 2.0 screens on every page from there, and `?ff=-wigg-2-0` keeps the old screens.
 */
const STICKY_FLAGS = new Set(['wigg-2-0']);

/** Flags that are on for everyone unless a link turned them off. WIGG 2.0 is the site now. */
const ON_BY_DEFAULT = new Set(['wigg-2-0']);
const STICKY_STORAGE_KEY = 'wigg:feature-flags:v1';

function readStickyFlags(): Set<string> {
  try {
    const raw = window.localStorage.getItem(STICKY_STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : []);
  } catch {
    return new Set();
  }
}

function writeStickyFlags(flags: Set<string>) {
  try {
    if (flags.size === 0) window.localStorage.removeItem(STICKY_STORAGE_KEY);
    else window.localStorage.setItem(STICKY_STORAGE_KEY, JSON.stringify([...flags]));
  } catch {
    // Storage unavailable: the flag still works for this page through the URL.
  }
}

function urlFlagEntries(queryString: string): string[] {
  try {
    const raw = new URLSearchParams(queryString).get('ff');
    if (!raw) return [];
    return raw
      .split(',')
      .map((entry) => entry.trim())
      .filter(Boolean);
  } catch {
    // Ignore malformed query strings and fall back to the default.
    return [];
  }
}

export function isFeatureFlagEnabled(flag: string, config: FeatureFlagConfig = {}): boolean {
  const { defaultValue = false, search } = config;
  const queryString =
    search !== undefined
      ? search
      : typeof window !== 'undefined'
        ? window.location.search
        : '';

  const entries = urlFlagEntries(queryString);
  const turnedOff = entries.includes(`-${flag}`);
  const turnedOn = !turnedOff && entries.includes(flag);
  const isSticky = STICKY_FLAGS.has(flag) && typeof window !== 'undefined';

  const optOut = `-${flag}`;
  if (isSticky && (turnedOn || turnedOff)) {
    const stored = readStickyFlags();
    const keep = turnedOn ? flag : optOut;
    const drop = turnedOn ? optOut : flag;
    if (!stored.has(keep) || stored.has(drop)) {
      stored.add(keep);
      stored.delete(drop);
      writeStickyFlags(stored);
    }
  }

  if (turnedOff) return false;
  if (turnedOn) return true;
  if (isSticky) {
    const stored = readStickyFlags();
    if (stored.has(optOut)) return false;
    if (stored.has(flag)) return true;
  }

  return ON_BY_DEFAULT.has(flag) || defaultValue;
}

export const useFeatureFlag = (flag: string, config: FeatureFlagConfig = {}): boolean =>
  isFeatureFlagEnabled(flag, config);
