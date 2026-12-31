import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { AuthProvider, useAuth } from '@/auth/AuthProvider';
import { platformSignIn } from '@/auth/platformSignIn';
import { supabase } from '@/lib/supabase';
import { colors } from '@/theme';

const pageHeader = {
  headerShown: true,
  headerBackTitle: 'Back',
  headerTintColor: colors.yellow,
  headerStyle: { backgroundColor: colors.navy },
  headerShadowVisible: false,
} as const;

function RootStack() {
  const { status } = useAuth();
  if (status === 'loading') return null; // the splash screen stays up until the saved session is read

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.navy } }}>
      <Stack.Protected guard={status === 'signedIn'}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="title/[kind]/[id]" options={pageHeader} />
        <Stack.Screen name="rate/[kind]/[id]" options={{ ...pageHeader, headerBackTitle: 'Cancel' }} />
        <Stack.Screen name="delete-account" options={{ ...pageHeader, title: 'Delete account' }} />
      </Stack.Protected>
      <Stack.Protected guard={status === 'signedOut'}>
        <Stack.Screen name="sign-in" />
      </Stack.Protected>
      <Stack.Screen name="auth-callback" />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider client={supabase} social={platformSignIn}>
      <StatusBar style="light" />
      <RootStack />
    </AuthProvider>
  );
}
