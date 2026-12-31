import { fireEvent, render, screen } from '@testing-library/react-native';
import { DeleteAccountScreen } from '../DeleteAccountScreen';

describe('DeleteAccountScreen', () => {
  it('asks once more before deleting', async () => {
    const onDelete = jest.fn(async () => ({ error: null }));
    await render(<DeleteAccountScreen email="gat@example.com" onDelete={onDelete} onCancel={jest.fn()} />);

    expect(screen.getByText(/gat@example.com/)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Delete account' }));
    expect(onDelete).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByRole('button', { name: 'Yes, delete my account' }));
    expect(onDelete).toHaveBeenCalledTimes(1);
  });

  it('goes back without deleting when they keep the account', async () => {
    const onDelete = jest.fn();
    const onCancel = jest.fn();
    await render(<DeleteAccountScreen onDelete={onDelete} onCancel={onCancel} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Delete account' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Keep my account' }));

    expect(onCancel).toHaveBeenCalled();
    expect(onDelete).not.toHaveBeenCalled();
  });

  it('says why when the delete fails', async () => {
    const onDelete = jest.fn(async () => ({ error: 'Could not find the function public.delete_my_account' }));
    await render(<DeleteAccountScreen onDelete={onDelete} onCancel={jest.fn()} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Delete account' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Yes, delete my account' }));

    expect(await screen.findByText('Could not find the function public.delete_my_account')).toBeTruthy();
  });
});
