import { useEffect, useState } from 'react';
import * as AppleAuthentication from 'expo-apple-authentication';
import { supabaseConfig } from '@/lib/supabase';
import { useAuth, type SocialProvider } from '@/auth/AuthProvider';
import { isAppleSignInAvailable } from '@/auth/platformSignIn';
import { SignInScreen } from '@/screens/SignInScreen';

export function AccountAccess({ prompt }: { prompt?: string }) {
  const { signInWithEmail, signUpWithEmail, signInWith } = useAuth();
  const [providers, setProviders] = useState<SocialProvider[]>([]);

  useEffect(() => {
    const controller = new AbortController();
    async function loadProviders() {
      const response = await fetch(supabaseConfig.url + '/auth/v1/settings', {
        headers: { apikey: supabaseConfig.anonKey },
        signal: controller.signal,
      });
      if (!response.ok) return;
      const { external } = await response.json();
      const enabled: SocialProvider[] = [];
      if (external?.google === true) enabled.push('google');
      if (external?.github === true) enabled.push('github');
      if (external?.apple === true && await isAppleSignInAvailable().catch(() => false)) enabled.push('apple');
      if (!controller.signal.aborted) setProviders(enabled);
    }
    // Email remains available if the settings endpoint is unreachable.
    void loadProviders().catch(() => {});
    return () => controller.abort();
  }, []);

  return (
    <SignInScreen
      onSignIn={signInWithEmail}
      onSignUp={signUpWithEmail}
      prompt={prompt}
      providers={providers}
      onProvider={providers.length ? signInWith : undefined}
      renderAppleButton={
        providers.includes('apple')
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
