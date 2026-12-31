import { fireEvent, render, screen } from '@testing-library/react-native';
import { HomeScreen } from '../HomeScreen';

describe('HomeScreen', () => {
  it('asks the 2.0 question', async () => {
    await render(<HomeScreen onSearch={jest.fn()} />);
    expect(screen.getByRole('header', { name: 'When does it get good?' })).toBeTruthy();
  });

  it('opens Search with what was typed', async () => {
    const onSearch = jest.fn();
    await render(<HomeScreen onSearch={onSearch} />);

    await fireEvent.changeText(screen.getByLabelText('Search titles'), 'Severance');
    await fireEvent(screen.getByLabelText('Search titles'), 'submitEditing');

    expect(onSearch).toHaveBeenCalledWith({ query: 'Severance', filter: 'all' });
  });

  it('opens Search on a category', async () => {
    const onSearch = jest.fn();
    await render(<HomeScreen onSearch={onSearch} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Games' }));

    expect(onSearch).toHaveBeenCalledWith({ query: '', filter: 'games' });
  });

  it('does nothing for an empty search', async () => {
    const onSearch = jest.fn();
    await render(<HomeScreen onSearch={onSearch} />);

    await fireEvent(screen.getByLabelText('Search titles'), 'submitEditing');

    expect(onSearch).not.toHaveBeenCalled();
  });
});
