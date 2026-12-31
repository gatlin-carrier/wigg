import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, popShadow, space } from '@/theme';

type Provider = 'apple' | 'google' | 'github';
type Result = { error: string | null };

interface Props {
  onSignIn: (email: string, password: string) => Promise<Result>;
  onProvider?: (provider: Provider) => Promise<Result>;
  /**
   * Draws Apple's own Sign in with Apple button, which Apple asks apps to use.
   * Left out where Apple sign-in isn't offered, such as Android.
   */
  renderAppleButton?: (onPress: () => void) => ReactNode;
}

const browserProviders: { id: Exclude<Provider, 'apple'>; label: string }[] = [
  { id: 'google', label: 'Continue with Google' },
  { id: 'github', label: 'Continue with GitHub' },
];

// Apple, Google and GitHub first, as on wigg.app, then email and password.
export function SignInScreen({ onSignIn, onProvider, renderAppleButton }: Props) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<'email' | Provider | null>(null);

  const run = async (which: 'email' | Provider, attempt: () => Promise<Result>) => {
    if (busy) return;
    setBusy(which);
    setError(null);
    const result = await attempt();
    setBusy(null);
    if (result.error) setError(result.error);
  };

  const submit = () => run('email', () => onSignIn(email.trim(), password));
  const withProvider = (provider: Provider) => {
    if (onProvider) void run(provider, () => onProvider(provider));
  };

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.body}>
        <Text style={styles.wordmark}>WIGG</Text>
        <Text style={styles.lead}>When it gets good.</Text>

        {onProvider ? (
          <View style={styles.providers}>
            {renderAppleButton ? (
              <View style={styles.appleButton}>{renderAppleButton(() => withProvider('apple'))}</View>
            ) : null}
            {browserProviders.map(({ id, label }) => (
              <Pressable
                key={id}
                accessibilityRole="button"
                accessibilityLabel={label}
                disabled={busy !== null}
                onPress={() => withProvider(id)}
                style={({ pressed }) => [styles.providerButton, pressed && styles.pressed]}
              >
                {busy === id ? (
                  <ActivityIndicator color={colors.ink} />
                ) : (
                  <Text style={styles.providerText}>{label}</Text>
                )}
              </Pressable>
            ))}
            <Text style={styles.or}>or use your email</Text>
          </View>
        ) : null}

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
          disabled={busy !== null || !email || !password}
          onPress={submit}
          style={({ pressed }) => [styles.button, pressed && styles.pressed]}
        >
          {busy === 'email' ? <ActivityIndicator color={colors.navy} /> : <Text style={styles.buttonText}>Sign in</Text>}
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
  providers: { gap: space.sm },
  appleButton: { height: 50 },
  providerButton: {
    borderColor: colors.ink,
    borderWidth: 1,
    borderRadius: 8,
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  providerText: { color: colors.ink, fontSize: 17, fontWeight: '600' },
  or: { color: colors.ink, opacity: 0.6, fontSize: 14, textAlign: 'center', marginTop: space.sm },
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
