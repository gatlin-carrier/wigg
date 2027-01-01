import type { ReactNode } from 'react';
import { useAuth } from '@/auth/AuthProvider';
import { rememberRating, type PendingRating } from '@/auth/emailLink';
import { SignInScreen } from '@/screens/SignInScreen';

// The website's OAuth settings can change independently of this email-only release.
export function AccountAccess({ prompt, footer, rating }: { prompt?: string; footer?: ReactNode; rating?: PendingRating }) {
  const { requestEmailLink, signInWithEmail, signUpWithEmail } = useAuth();
  return (
    <SignInScreen
      prompt={prompt}
      footer={footer}
      onEmailLink={async email => {
        await rememberRating(rating);
        return requestEmailLink(email);
      }}
      onSignIn={signInWithEmail}
      onSignUp={async (email, password) => {
        await rememberRating(rating);
        return signUpWithEmail(email, password);
      }}
    />
  );
}
