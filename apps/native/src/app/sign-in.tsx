import { useEffect, useState } from 'react';
import * as AppleAuthentication from 'expo-apple-authentication';
import { useAuth } from '@/auth/AuthProvider';
import { isAppleSignInAvailable } from '@/auth/platformSignIn';
import { SignInScreen } from '@/screens/SignInScreen';

export default function SignInRoute() {
  const { signInWithEmail, signInWith } = useAuth();
  const [appleAvailable, setAppleAvailable] = useState(false);

  useEffect(() => {
    let active = true;
    isAppleSignInAvailable()
      .then((available) => active && setAppleAvailable(available))
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  return (
    <SignInScreen
      onSignIn={signInWithEmail}
      onProvider={signInWith}
      renderAppleButton={
        appleAvailable
          ? (onPress) => (
              <AppleAuthentication.AppleAuthenticationButton
                buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
                buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.WHITE}
                cornerRadius={8}
                style={{ flex: 1 }}
                onPress={onPress}
              />
            )
          : undefined
      }
    />
  );
}
