import { describe, it, expect } from 'vitest';
import { formatT2G } from '../format';

describe('formatT2G', () => {
  it('should return empty string for null/undefined percentage', () => {
    expect(formatT2G(null)).toBe('');
    expect(formatT2G(undefined)).toBe('');
  });

  it('should return just percentage when no runtime or mediaType provided', () => {
    expect(formatT2G(35)).toBe('35%');
    expect(formatT2G(67.8)).toBe('68%');
  });

  it('should format book/manga with page numbers', () => {
    expect(formatT2G(25, 400, 'book')).toBe('25% (~page 100)');
    expect(formatT2G(50, 200, 'manga')).toBe('50% (~page 100)');
  });

  it('should format movie/TV with time duration', () => {
    expect(formatT2G(25, 120, 'movie')).toBe('25% (~30m)');
    expect(formatT2G(50, 180, 'tv')).toBe('50% (~1h 30m)');
    expect(formatT2G(10, 60, 'movie')).toBe('10% (~6m)');
  });

  it('should format game duration with heuristic for hours vs minutes', () => {
    // Low runtime (< 200) treated as hours and converted to minutes
    expect(formatT2G(50, 20, 'game')).toBe('50% (~10h)'); // 20 hours * 60 = 1200 min, 50% = 600 min = 10h
    // High runtime (>= 200) treated as minutes
    expect(formatT2G(25, 400, 'game')).toBe('25% (~1h 40m)'); // 400 min, 25% = 100 min = 1h 40m
  });
});
describe('display helpers', () => {
  it('formats runtimes and durations people can read', async () => {
    const { formatRuntime, formatDuration } = await import('../format');
    expect(formatRuntime(155)).toBe('2h 35m');
    expect(formatRuntime(120)).toBe('2h');
    expect(formatRuntime(45)).toBe('45m');
    expect(formatDuration(3600)).toBe('1h');
    expect(formatDuration(2160)).toBe('36m');
    expect(formatDuration(61200)).toBe('17h');
    expect(formatDuration(108000)).toBe('30h');
    expect(formatDuration(45)).toBe('45s');
  });

  it('turns rating tags into the words the rating page uses', async () => {
    const { ratingWordFromTags, withoutRatingTags } = await import('../format');
    expect(ratingWordFromTags(['rating_0'])).toBe('zzz');
    expect(ratingWordFromTags(['plot', 'rating_3'])).toBe('peak');
    expect(ratingWordFromTags(['plot'])).toBeUndefined();
    expect(withoutRatingTags(['rating_2', 'plot-twist'])).toEqual(['plot-twist']);
  });

  it('spots the notes the rating page writes by itself', async () => {
    const { isGeneratedNote } = await import('../format');
    expect(isGeneratedNote('Gets good at 1h 0m - Rating: 0')).toBe(true);
    expect(isGeneratedNote('Opening heist (0h 12m) - Rating: 2')).toBe(true);
    expect(isGeneratedNote('The heist scene changes everything')).toBe(false);
    expect(isGeneratedNote(undefined)).toBe(false);
  });
});
