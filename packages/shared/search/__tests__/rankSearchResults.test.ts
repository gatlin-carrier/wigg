import { expect, it } from 'vitest';
import { rankSearchResults, type SearchResultItem } from '../rankSearchResults';

function result(title: string, type: SearchResultItem['type'], popularity: number): SearchResultItem {
  const id = type + '-' + title;
  return { title, type, popularity, id, url: '/' + id, providerLabel: type };
}

it('puts the original game ahead of a popular namesake movie and sequel', () => {
  const original = result('Elden Ring', 'game', 92);
  const sequel = result('Elden Ring Nightreign', 'game', 100);
  const movie = result('Elden Ring', 'movie', 100);
  expect(rankSearchResults([movie, sequel, original], 'Elden Ring')[0]).toBe(original);
  expect(rankSearchResults([sequel, original], 'Eldan Ring')[0]).toBe(original);
  expect(rankSearchResults([original, sequel], 'Elden Ring Nightreign')[0]).toBe(sequel);
});

it('retains an exact title written without Latin letters', () => {
  const game = result('龍が如く', 'game', 80);
  expect(rankSearchResults([game], game.title)[0]).toBe(game);
});

it('keeps a matching base game ahead of unrelated books for a qualified query', () => {
  const game = result('Grand Theft Auto V', 'game', 80);
  const book = result('GameShark', 'book', 100);
  expect(rankSearchResults([book, game], 'Grand Theft Auto V: Story Mode')[0]).toBe(game);
});

it('keeps a requested sequel ahead of the original and companion books', () => {
  const sequel = result('Hollow Knight: Silksong', 'game', 0);
  const original = result('Hollow Knight', 'game', 99);
  const guide = result('Hollow Knight: Silksong Guide', 'book', 100);
  expect(rankSearchResults([guide, original, sequel], 'Hollow Knight: Silksong')[0]).toBe(sequel);
});
