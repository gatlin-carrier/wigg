import { fireEvent, render, screen } from '@testing-library/react-native';
import { summarizeClicks } from '@shared/wigg/clickSummary';
import type { TitleDetails } from '@shared/titles/titleDetails';
import { TitleScreen } from '../TitleScreen';

const eldenRing: TitleDetails = {
  kind: 'game',
  title: 'Elden Ring',
  year: '2022',
  overview: 'Rise, Tarnished.',
  genres: ['RPG'],
  score: { label: 'IGDB rating', value10: 9.5 },
  link: { label: 'View on IGDB', url: 'https://www.igdb.com/games/elden-ring' },
  community: { type: 'game', title: 'Elden Ring', externalId: '119133' },
};

const answered = summarizeClicks({
  scale: 'game',
  reports: Array.from({ length: 4 }, () => ({ aspect: 'both' as const, outcome: 'clicked' as const, click_range: '1-3h' as const })),
});

describe('TitleScreen', () => {
  it('answers when it gets good, then says what the title is', async () => {
    await render(
      <TitleScreen loadDetails={jest.fn(async () => eldenRing)} loadSummary={jest.fn(async () => answered)} />
    );

    expect(await screen.findByRole('header', { name: 'Elden Ring' })).toBeTruthy();
    expect(await screen.findByText('1–3 hours in')).toBeTruthy();
    expect(screen.getByText('Half of 4 players who said when it clicked put it here or sooner.')).toBeTruthy();
    expect(screen.getByText('Rise, Tarnished.')).toBeTruthy();
    expect(screen.getByText('9.5/10')).toBeTruthy();
  });

  it('reads the ratings for the title it loaded', async () => {
    const loadSummary = jest.fn(async () => answered);
    await render(<TitleScreen loadDetails={jest.fn(async () => eldenRing)} loadSummary={loadSummary} />);

    await screen.findByText('1–3 hours in');
    expect(loadSummary).toHaveBeenCalledWith(eldenRing);
  });

  it('invites the first rating when nobody has rated', async () => {
    await render(
      <TitleScreen loadDetails={jest.fn(async () => eldenRing)} loadSummary={jest.fn(async () => summarizeClicks({ scale: 'game' }))} />
    );
    expect(await screen.findByText('No answer yet')).toBeTruthy();
  });

  it('offers to try again when the title fails to load', async () => {
    const loadDetails = jest.fn().mockRejectedValueOnce(new Error('TMDB 500')).mockResolvedValueOnce(eldenRing);
    await render(<TitleScreen loadDetails={loadDetails} loadSummary={jest.fn(async () => answered)} />);

    await fireEvent.press(await screen.findByRole('button', { name: 'Try again' }));

    expect(await screen.findByRole('header', { name: 'Elden Ring' })).toBeTruthy();
  });
});

describe('TitleScreen rating', () => {
  it('opens the rating question for the loaded title', async () => {
    const onRate = jest.fn();
    await render(
      <TitleScreen loadDetails={jest.fn(async () => eldenRing)} loadSummary={jest.fn(async () => answered)} onRate={onRate} />
    );

    await fireEvent.press(await screen.findByRole('button', { name: 'When did it click for you?' }));

    expect(onRate).toHaveBeenCalledWith(eldenRing);
  });

  it('reads the answer again when it comes back into view', async () => {
    const loadDetails = jest.fn(async () => eldenRing);
    const loadSummary = jest.fn(async () => answered);
    const view = await render(<TitleScreen loadDetails={loadDetails} loadSummary={loadSummary} refreshKey={0} />);
    await screen.findByText('1–3 hours in');

    await view.rerender(<TitleScreen loadDetails={loadDetails} loadSummary={loadSummary} refreshKey={1} />);

    await screen.findByText('1–3 hours in');
    expect(loadSummary).toHaveBeenCalledTimes(2);
  });
});
