import { describe, it, expect } from 'vitest';
import { toStoredMediaType, toStoredPosition } from '../wiggPoints';

describe('toStoredPosition', () => {
  it.each([
    [45, 'sec', { kind: 'sec', value: 45 }],
    [30, 'min', { kind: 'sec', value: 1800 }],
    [1.5, 'hour', { kind: 'sec', value: 5400 }],
    [212, 'page', { kind: 'page', value: 212 }],
  ] as const)('stores %d %s as %o', (value, unit, stored) => {
    expect(toStoredPosition(value, unit)).toEqual(stored);
  });
});

describe('toStoredMediaType', () => {
  it.each([
    ['Game', 'game'],
    ['Movie', 'movie'],
    ['TV Show', 'tv'],
    ['Book', 'book'],
    ['Podcast', 'podcast'],
  ] as const)('stores %s as %s', (label, stored) => {
    expect(toStoredMediaType(label)).toBe(stored);
  });
});
