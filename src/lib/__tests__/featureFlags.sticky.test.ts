import { beforeEach, describe, expect, it } from 'vitest';
import { isFeatureFlagEnabled } from '../featureFlags';

describe('the WIGG 2.0 flag stays on between pages', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('is off by default', () => {
    expect(isFeatureFlagEnabled('wigg-2-0', { search: '' })).toBe(false);
  });

  it('stays on for later pages after a link turns it on once', () => {
    expect(isFeatureFlagEnabled('wigg-2-0', { search: 'ff=wigg-2-0' })).toBe(true);

    expect(isFeatureFlagEnabled('wigg-2-0', { search: 'q=elden+ring' })).toBe(true);
  });

  it('turns off again with a minus sign in front of its name', () => {
    isFeatureFlagEnabled('wigg-2-0', { search: 'ff=wigg-2-0' });

    expect(isFeatureFlagEnabled('wigg-2-0', { search: 'ff=-wigg-2-0' })).toBe(false);
    expect(isFeatureFlagEnabled('wigg-2-0', { search: '' })).toBe(false);
  });

  it('does not keep flags that only apply to one visit', () => {
    expect(isFeatureFlagEnabled('media-details-data-layer', { search: 'ff=media-details-data-layer' })).toBe(true);

    expect(isFeatureFlagEnabled('media-details-data-layer', { search: '' })).toBe(false);
  });

  it('still works when storage is unavailable', () => {
    const original = Object.getOwnPropertyDescriptor(window, 'localStorage');
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      get() {
        throw new Error('blocked');
      },
    });
    try {
      expect(isFeatureFlagEnabled('wigg-2-0', { search: 'ff=wigg-2-0' })).toBe(true);
      expect(isFeatureFlagEnabled('wigg-2-0', { search: '' })).toBe(false);
    } finally {
      if (original) Object.defineProperty(window, 'localStorage', original);
    }
  });
});
