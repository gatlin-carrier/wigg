interface FeatureFlagConfig {
  defaultValue?: boolean;
  search?: string;
}

export function isFeatureFlagEnabled(flag: string, config: FeatureFlagConfig = {}): boolean {
  const { defaultValue = false, search } = config;
  const queryString =
    search !== undefined
      ? search
      : typeof window !== 'undefined'
        ? window.location.search
        : '';

  try {
    const raw = new URLSearchParams(queryString).get('ff');
    if (raw) {
      const enabled = raw
        .split(',')
        .map((entry) => entry.trim())
        .filter(Boolean);
      if (enabled.includes(flag)) return true;
    }
  } catch {
    // Ignore malformed query strings and fall back to the default.
  }

  return defaultValue;
}

export const useFeatureFlag = (flag: string, config: FeatureFlagConfig = {}): boolean =>
  isFeatureFlagEnabled(flag, config);
