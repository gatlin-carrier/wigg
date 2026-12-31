import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, popShadow, space } from '@/theme';

interface Props {
  onSignIn: (email: string, password: string) => Promise<{ error: string | null }>;
}

// Email and password for now. Google, GitHub and Sign in with Apple come in a later PR.
export function SignInScreen({ onSignIn }: Props) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    setError(null);
    const result = await onSignIn(email.trim(), password);
    setBusy(false);
    if (result.error) setError(result.error);
  };

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.body}>
        <Text style={styles.wordmark}>WIGG</Text>
        <Text style={styles.lead}>When it gets good.</Text>

        <TextInput
          accessibilityLabel="Email"
          autoCapitalize="none"
          autoComplete="email"
          inputMode="email"
          placeholder="Email"
          placeholderTextColor="rgba(247, 242, 232, 0.5)"
          style={styles.input}
          value={email}
          onChangeText={setEmail}
        />
        <TextInput
          accessibilityLabel="Password"
          autoComplete="current-password"
          placeholder="Password"
          placeholderTextColor="rgba(247, 242, 232, 0.5)"
          secureTextEntry
          style={styles.input}
          value={password}
          onChangeText={setPassword}
        />

        {error ? (
          <Text accessibilityRole="alert" style={styles.error}>
            {error}
          </Text>
        ) : null}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Sign in"
          disabled={busy || !email || !password}
          onPress={submit}
          style={({ pressed }) => [styles.button, pressed && styles.pressed]}
        >
          {busy ? <ActivityIndicator color={colors.navy} /> : <Text style={styles.buttonText}>Sign in</Text>}
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.navy },
  body: { flex: 1, justifyContent: 'center', padding: space.lg, gap: space.md },
  wordmark: { color: colors.ink, fontSize: 40, fontWeight: '700', fontFamily: 'Courier', letterSpacing: 4 },
  lead: { color: colors.ink, fontSize: 18, marginBottom: space.md },
  input: {
    backgroundColor: colors.field,
    color: colors.ink,
    borderColor: 'rgba(247, 242, 232, 0.15)',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: space.md,
    paddingVertical: 14,
    fontSize: 16,
  },
  error: { color: colors.pink, fontSize: 15 },
  button: {
    ...popShadow,
    backgroundColor: colors.yellow,
    borderRadius: 8,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: space.sm,
  },
  pressed: { opacity: 0.85 },
  buttonText: { color: colors.navy, fontSize: 17, fontWeight: '700' },
});
