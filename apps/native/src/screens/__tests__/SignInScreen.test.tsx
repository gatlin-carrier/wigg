import { fireEvent, render, screen } from '@testing-library/react-native';
import { Pressable, Text } from 'react-native';
import { SignInScreen } from '../SignInScreen';

describe('SignInScreen', () => {
  it('signs in with the email and password typed', async () => {
    const signIn = jest.fn(async () => ({ error: null }));
    await render(<SignInScreen onSignIn={signIn} />);

    await fireEvent.changeText(screen.getByLabelText('Email'), 'gat@example.com');
    await fireEvent.changeText(screen.getByLabelText('Password'), 'not-a-real-password');
    await fireEvent.press(screen.getByRole('button', { name: 'Sign in' }));

    expect(signIn).toHaveBeenCalledWith('gat@example.com', 'not-a-real-password');
  });

  it("shows Supabase's reason when sign-in fails", async () => {
    const signIn = jest.fn(async () => ({ error: 'Invalid login credentials' }));
    await render(<SignInScreen onSignIn={signIn} />);

    await fireEvent.changeText(screen.getByLabelText('Email'), 'gat@example.com');
    await fireEvent.changeText(screen.getByLabelText('Password'), 'wrong');
    await fireEvent.press(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByText('Invalid login credentials')).toBeTruthy();
  });

  it('signs in with Google or GitHub', async () => {
    const onProvider = jest.fn(async () => ({ error: null }));
    await render(<SignInScreen onSignIn={jest.fn()} onProvider={onProvider} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Continue with GitHub' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Continue with Google' }));

    expect(onProvider).toHaveBeenNthCalledWith(1, 'github');
    expect(onProvider).toHaveBeenNthCalledWith(2, 'google');
  });

  it("shows Apple's button only where it's offered, and signs in with Apple from it", async () => {
    const onProvider = jest.fn(async () => ({ error: null }));
    const { rerender } = await render(<SignInScreen onSignIn={jest.fn()} onProvider={onProvider} />);
    expect(screen.queryByRole('button', { name: 'Continue with Apple' })).toBeNull();

    await rerender(
      <SignInScreen
        onSignIn={jest.fn()}
        onProvider={onProvider}
        renderAppleButton={(onPress) => (
          <Pressable accessibilityRole="button" accessibilityLabel="Continue with Apple" onPress={onPress}>
            <Text>Continue with Apple</Text>
          </Pressable>
        )}
      />
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Continue with Apple' }));

    expect(onProvider).toHaveBeenCalledWith('apple');
  });

  it("shows the reason when a provider sign-in fails, and nothing when it's cancelled", async () => {
    const onProvider = jest
      .fn()
      .mockResolvedValueOnce({ error: null, cancelled: true })
      .mockResolvedValueOnce({ error: 'Provider is not enabled' });
    await render(<SignInScreen onSignIn={jest.fn()} onProvider={onProvider} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Continue with Google' }));
    expect(screen.queryByRole('alert')).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: 'Continue with Google' }));
    expect(await screen.findByText('Provider is not enabled')).toBeTruthy();
  });
});

it('guides a new user through confirmation and back to sign-in', async () => {
  const signup = jest.fn(async () => ({ error: null, needsConfirmation: true }));
  const login = jest.fn(async () => ({ error: null }));
  await render(<SignInScreen onSignIn={login} onSignUp={signup} />);
  await fireEvent.press(screen.getByRole('button', { name: 'Create account' }));
  await fireEvent.changeText(screen.getByLabelText('Email'), ' new@example.com ');
  await fireEvent.changeText(screen.getByLabelText('Password'), ' secret phrase ');
  await fireEvent.press(screen.getByRole('button', { name: 'Create account' }));
  expect(signup).toHaveBeenCalledWith('new@example.com', ' secret phrase ');
  expect(await screen.findByText(/check your email/i)).toBeTruthy();
  expect(login).not.toHaveBeenCalled();
  expect(screen.getByLabelText('Password').props.value).toBe('');
  expect(screen.getByRole('button', { name: 'Sign in' })).toBeTruthy();
});

it('allows retry after a failed network request', async () => {
  const login = jest.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue({ error: null });
  await render(<SignInScreen onSignIn={login} />);
  await fireEvent.changeText(screen.getByLabelText('Email'), 'new@example.com');
  await fireEvent.changeText(screen.getByLabelText('Password'), 'test-password');
  await fireEvent.press(screen.getByRole('button', { name: 'Sign in' }));
  expect(await screen.findByRole('alert')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Sign in' }));
  expect(login).toHaveBeenCalledTimes(2);
});
