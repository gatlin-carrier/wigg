import { useAuth } from '@/auth/AuthProvider';
import { SignInScreen } from '@/screens/SignInScreen';

export default function SignInRoute() {
  const { signInWithEmail } = useAuth();
  return <SignInScreen onSignIn={signInWithEmail} />;
}
