import { Redirect } from 'expo-router';

/**
 * Google and GitHub return to wigg://auth-callback. The sign-in sheet reads that link itself,
 * so if the app is opened at it, there's nothing to show: go home (or to sign-in when signed out).
 */
export default function AuthCallbackRoute() {
  return <Redirect href="/" />;
}
