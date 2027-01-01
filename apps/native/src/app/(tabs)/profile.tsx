import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useAuth } from '@/auth/AuthProvider';
import { AccountAccess } from '@/auth/AccountAccess';
import { colors, space } from '@/theme';

export default function ProfileTab() {
  const { session, signOut } = useAuth();
  const router = useRouter();

  if (!session) return <AccountAccess />;

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <View style={styles.body}>
        <Text accessibilityRole="header" style={styles.title}>
          Profile
        </Text>
        <Text style={styles.text}>Signed in as {session?.user.email}</Text>
        <Pressable accessibilityRole="button" onPress={signOut} style={styles.button}>
          <Text style={styles.buttonText}>Sign out</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => router.push('/delete-account')} style={styles.deleteLink}>
          <Text style={styles.deleteText}>Delete account</Text>
        </Pressable>

        <View style={styles.credits}>
          <Text accessibilityRole="header" style={styles.creditsTitle}>
            Credits
          </Text>
          <Text style={styles.creditsText}>This product uses the TMDB API but is not endorsed or certified by TMDB.</Text>
          <Text accessibilityRole="link" onPress={() => Linking.openURL('https://www.themoviedb.org')} style={styles.link}>
            themoviedb.org
          </Text>
          <Text style={styles.creditsText}>Game data from IGDB. Book data from Open Library.</Text>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.navy },
  body: { padding: space.lg, gap: space.md },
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
  deleteLink: { alignItems: 'center', paddingVertical: space.sm },
  deleteText: { color: colors.pink, fontSize: 15, fontWeight: '600' },
  credits: { marginTop: space.lg, gap: space.sm },
  creditsTitle: { color: colors.ink, fontSize: 16, fontWeight: '600' },
  creditsText: { color: colors.ink, opacity: 0.75, fontSize: 14, lineHeight: 20 },
  link: { color: colors.yellow, fontSize: 14, textDecorationLine: 'underline' },
});
