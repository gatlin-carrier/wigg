import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useAuth } from '@/auth/AuthProvider';
import { AccountAccess } from '@/auth/AccountAccess';
import { AppInfo } from '@/components/AppInfo';
import { colors, space } from '@/theme';

export default function ProfileTab() {
  const { session, signOut } = useAuth();
  const router = useRouter();
  const [exit, setExit] = useState<'idle' | 'busy' | 'failed'>('idle');

  async function leave() {
    if (exit === 'busy') return;
    setExit('busy');
    setExit(await signOut() ? 'idle' : 'failed');
  }

  if (!session) return <AccountAccess footer={<AppInfo />} />;

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView contentContainerStyle={styles.body}>
        <Text accessibilityRole="header" style={styles.title}>
          Profile
        </Text>
        <Text style={styles.text}>Signed in as {session.user.email}</Text>
        {exit === 'failed' ? (
          <Text accessibilityRole="alert" style={styles.deleteText}>Couldn’t sign out. Check your connection and try again.</Text>
        ) : null}
        <Pressable accessibilityRole="button" onPress={leave} disabled={exit === 'busy'} style={styles.button}>
          <Text style={styles.buttonText}>{exit === 'busy' ? 'Signing out…' : 'Sign out'}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" disabled={exit === 'busy'} onPress={() => router.push('/delete-account')} style={styles.deleteLink}>
          <Text style={styles.deleteText}>Delete account</Text>
        </Pressable>

        <AppInfo />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.navy },
  body: { padding: space.lg, paddingBottom: 120, gap: space.md },
  title: { color: colors.ink, fontSize: 32, fontWeight: '700' },
  text: { color: colors.ink, fontSize: 16 },
  button: {
    borderColor: colors.ink,
    borderWidth: 1,
    borderRadius: 8,
    paddingVertical: 14,
    alignItems: 'center',
  },
  buttonText: { color: colors.ink, fontSize: 16, fontWeight: '600' },
  deleteLink: { alignItems: 'center', justifyContent: 'center', minHeight: 44 },
  deleteText: { color: colors.pink, fontSize: 15, fontWeight: '600' },
});
