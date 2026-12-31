import { fireEvent, render, screen } from '@testing-library/react-native';
import type { TitleDetails } from '@shared/titles/titleDetails';
import { RateScreen } from '../RateScreen';

const eldenRing: TitleDetails = {
  kind: 'game',
  title: 'Elden Ring',
  year: '2022',
  genres: [],
  community: { type: 'game', title: 'Elden Ring', externalId: '119133' },
};
const inception: TitleDetails = { ...eldenRing, kind: 'movie', title: 'Inception', community: { type: 'movie', title: 'Inception', externalId: '27205' } };

const renderRate = async (details: TitleDetails, save = jest.fn(async () => undefined), onDone = jest.fn()) => {
  await render(<RateScreen loadDetails={jest.fn(async () => details)} userId="user-1" save={save} onDone={onDone} />);
  await screen.findByRole('header', { name: `When did ${details.title} click for you?` });
  return { save, onDone };
};

describe('RateScreen', () => {
  it('saves the range picked, for the aspect picked', async () => {
    const { save } = await renderRate(eldenRing);

    await fireEvent.press(screen.getByRole('button', { name: 'Gameplay' }));
    await fireEvent.press(screen.getByRole('button', { name: '1–3 hours' }));
    await fireEvent.changeText(screen.getByLabelText('Why did it click? (optional)'), 'Limgrave opens up.');
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));

    expect(save).toHaveBeenCalledWith({
      userId: 'user-1',
      details: eldenRing,
      aspect: 'gameplay',
      answer: '1-3h',
      note: 'Limgrave opens up.',
      spoiler: false,
    });
    expect(await screen.findByText('Saved. Thanks!')).toBeTruthy();
  });

  it("asks nothing about gameplay or story for a movie, and uses the movie's own ranges", async () => {
    const { save } = await renderRate(inception);

    expect(screen.queryByRole('button', { name: 'Gameplay' })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: "I'm still watching" }));
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));

    expect(save).toHaveBeenCalledWith(expect.objectContaining({ aspect: 'both', answer: 'still_playing' }));
  });

  it('keeps Save off until something is picked', async () => {
    const { save } = await renderRate(eldenRing);
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    expect(save).not.toHaveBeenCalled();
  });

  it('says so when saving fails, and keeps the answer', async () => {
    const save = jest.fn().mockRejectedValueOnce(new Error('offline'));
    await renderRate(eldenRing, save);

    await fireEvent.press(screen.getByRole('button', { name: 'It never clicked' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByText("We couldn't save your answer. Check your connection and try again.")).toBeTruthy();
    expect(screen.getByRole('button', { name: 'It never clicked' }).props.accessibilityState).toMatchObject({ selected: true });
  });

  it('goes back to the title after saving', async () => {
    const { onDone } = await renderRate(eldenRing);
    await fireEvent.press(screen.getByRole('button', { name: 'It never clicked' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));

    await fireEvent.press(await screen.findByRole('button', { name: 'Back to Elden Ring' }));

    expect(onDone).toHaveBeenCalled();
  });
});
