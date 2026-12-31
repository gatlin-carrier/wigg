import { fireEvent, render, screen } from '@testing-library/react-native';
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
});
