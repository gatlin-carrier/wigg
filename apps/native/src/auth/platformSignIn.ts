import * as AppleAuthentication from 'expo-apple-authentication';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import type { SocialSignInDeps } from './AuthProvider';

// Lets the browser sheet close itself when Google or GitHub return to the app (needed on web builds; harmless on phones).
WebBrowser.maybeCompleteAuthSession();

/**
 * The app's return link after Google or GitHub: wigg://auth-callback in a real build,
 * an exp:// link while testing in Expo Go. Both must be on Supabase's list of redirect links.
 */
export const authRedirectUrl = Linking.createURL('auth-callback');

export const platformSignIn: SocialSignInDeps = {
  apple: {
    requestCredential: () =>
      AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
        ],
      }),
  },
  browser: {
    redirectTo: authRedirectUrl,
    openAuthSession: (url, redirectTo) => WebBrowser.openAuthSessionAsync(url, redirectTo),
  },
};

/** Sign in with Apple shows only on Apple devices that offer it (not on Android). */
export const isAppleSignInAvailable = () => AppleAuthentication.isAvailableAsync();
