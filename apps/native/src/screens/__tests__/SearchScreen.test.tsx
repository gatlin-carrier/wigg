import { fireEvent, render, screen } from '@testing-library/react-native';
import type { SearchResultItem } from '@shared/search/rankSearchResults';
import type { TitleFilter, TitleSearchResult } from '@shared/search/searchTitles';
import { SearchScreen } from '../SearchScreen';

const eldenRing: SearchResultItem = {
  id: '119133',
  title: 'Elden Ring',
  type: 'game',
  providerLabel: 'IGDB',
  url: '/media/game/119133',
  year: 2022,
  popularity: 95,
};
const nightreign: SearchResultItem = { ...eldenRing, id: '1', title: 'Elden Ring Nightreign', url: '/media/game/1', year: 2025 };

const renderSearch = async (
  search: (q: string, f: TitleFilter) => Promise<TitleSearchResult>,
  props: { initialQuery?: string; initialFilter?: TitleFilter } = {}
) => render(<SearchScreen search={search} {...props} />);

describe('SearchScreen', () => {
  it('shows the best match first, then the other results', async () => {
    const search = jest.fn(async () => ({ items: [eldenRing, nightreign], failedCount: 0 }));
    await renderSearch(search, { initialQuery: 'elden ring' });

    expect(await screen.findByLabelText('Best match: Elden Ring, Game, 2022')).toBeTruthy();
    expect(screen.getByText('Elden Ring Nightreign')).toBeTruthy();
    expect(search).toHaveBeenCalledWith('elden ring', 'all');
  });

  it('searches again when a filter is picked', async () => {
    const search = jest.fn(async () => ({ items: [eldenRing], failedCount: 0 }));
    await renderSearch(search, { initialQuery: 'elden ring' });
    await screen.findByLabelText('Best match: Elden Ring, Game, 2022');

    await fireEvent.press(screen.getByRole('button', { name: 'Games' }));

    expect(search).toHaveBeenLastCalledWith('elden ring', 'games');
  });

  it('offers to try again when the sources failed', async () => {
    const search = jest
      .fn()
      .mockResolvedValueOnce({ items: [], failedCount: 2 })
      .mockResolvedValueOnce({ items: [eldenRing], failedCount: 0 });
    await renderSearch(search, { initialQuery: 'elden ring' });

    await fireEvent.press(await screen.findByRole('button', { name: 'Try again' }));

    expect(await screen.findByLabelText('Best match: Elden Ring, Game, 2022')).toBeTruthy();
  });

  it('says so when nothing matches', async () => {
    const search = jest.fn(async () => ({ items: [], failedCount: 0 }));
    await renderSearch(search, { initialQuery: 'zzzz' });

    expect(await screen.findByText('No results for "zzzz"')).toBeTruthy();
  });

  it('searches what is typed', async () => {
    const search = jest.fn(async () => ({ items: [eldenRing], failedCount: 0 }));
    await renderSearch(search);

    await fireEvent.changeText(screen.getByLabelText('Search titles'), 'elden ring');
    await fireEvent(screen.getByLabelText('Search titles'), 'submitEditing');

    expect(search).toHaveBeenCalledWith('elden ring', 'all');
  });
});

describe('SearchScreen results', () => {
  it('opens the title a result is for', async () => {
    const onOpen = jest.fn();
    await render(
      <SearchScreen search={jest.fn(async () => ({ items: [eldenRing, nightreign], failedCount: 0 }))} onOpen={onOpen} initialQuery="elden ring" />
    );

    await fireEvent.press(await screen.findByRole('button', { name: 'Best match: Elden Ring, Game, 2022' }));

    expect(onOpen).toHaveBeenCalledWith(eldenRing);
  });
});
