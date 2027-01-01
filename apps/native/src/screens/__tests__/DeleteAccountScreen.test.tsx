import { fireEvent, render, screen } from '@testing-library/react-native';
import { DeleteAccountScreen } from '@/screens/DeleteAccountScreen';

describe('DeleteAccountScreen', () => {
  it('asks once more before deleting', async () => {
    const onDelete = jest.fn(async () => ({ error: null }));
    await render(<DeleteAccountScreen email="gat@example.com" onDelete={onDelete} onCancel={jest.fn()} onSignOut={jest.fn()} />);

    expect(screen.getByText(/gat@example.com/)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Delete account' }));
    expect(onDelete).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByRole('button', { name: 'Yes, delete my account' }));
    expect(onDelete).toHaveBeenCalledTimes(1);
  });

  it('goes back without deleting when they keep the account', async () => {
    const onDelete = jest.fn();
    const onCancel = jest.fn();
    await render(<DeleteAccountScreen onDelete={onDelete} onCancel={onCancel} onSignOut={jest.fn()} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Delete account' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Keep my account' }));

    expect(onCancel).toHaveBeenCalled();
    expect(onDelete).not.toHaveBeenCalled();
  });

  it('keeps database details private and lets the user retry or cancel a failed deletion', async () => {
    const onDelete = jest.fn(async () => ({ error: 'Could not find the function public.delete_my_account' }));
    await render(<DeleteAccountScreen onDelete={onDelete} onCancel={jest.fn()} onSignOut={jest.fn()} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Delete account' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Yes, delete my account' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/try again/i);
    expect(screen.queryByText(/delete_my_account/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Yes, delete my account' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Keep my account' })).toBeEnabled();
  });

  it('recovers if the connection drops during deletion', async () => {
    const onDelete = jest.fn().mockRejectedValueOnce(new Error('socket closed')).mockResolvedValue({ error: null });
    await render(<DeleteAccountScreen onDelete={onDelete} onCancel={jest.fn()} onSignOut={jest.fn()} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Delete account' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Yes, delete my account' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/try again/i);
    await fireEvent.press(screen.getByRole('button', { name: 'Yes, delete my account' }));
    expect(onDelete).toHaveBeenCalledTimes(2);
  });
});
