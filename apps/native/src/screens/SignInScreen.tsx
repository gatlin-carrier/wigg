import { useState, type ReactNode } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, popShadow, space } from '@/theme';

type Provider = 'apple' | 'google' | 'github';
type Result = { error: string | null };

interface Props {
  prompt?: string;
  footer?: ReactNode;
  providers?: readonly Provider[];
  onEmailLink?: (email: string) => Promise<Result>;
  onSignIn: (email: string, password: string) => Promise<Result>;
  onSignUp?: (email: string, password: string) => Promise<{ error: string | null; needsConfirmation: boolean }>;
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

export function SignInScreen({ prompt, footer, providers, onEmailLink, onSignIn, onSignUp, onProvider, renderAppleButton }: Props) {
  const [register, setRegister] = useState(false);
  const [notice, setNotice] = useState('');
  const action = register ? 'Create account' : 'Sign in';
  const alternate = register ? 'Sign in' : 'Create account';
  const showEmailLink = onEmailLink && !register;
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<'email' | 'link' | Provider | null>(null);

  const run = async (which: 'email' | 'link' | Provider, attempt: () => Promise<Result>) => {
    if (busy) return;
    setBusy(which);
    setError(null);
    setNotice('');
    try {
      const result = await attempt();
      setError(result.error);
    } catch {
      setError('Could not connect. Check your connection and try again.');
    } finally {
      setBusy(null);
    }
  };

  const submit = () => run('email', async () => {
    if (!register || !onSignUp) return onSignIn(email.trim(), password);
    const result = await onSignUp(email.trim(), password);
    if (!result.error && result.needsConfirmation) {
      setPassword('');
      setRegister(false);
      const alternative = onEmailLink ? 'Sign in or request an email link.' : 'Sign in with your password.';
      setNotice(`Check your email. Open the newest link on this device to confirm your account. Already have an account? ${alternative}`);
    }
    return result;
  });
  const withProvider = (provider: Provider) => {
    if (onProvider) void run(provider, () => onProvider(provider));
  };

  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={[styles.body, !!footer && styles.withTabBar]} keyboardShouldPersistTaps="handled">
          <Text style={styles.wordmark}>WIGG</Text>
          <Text style={styles.lead}>{prompt ?? 'Sign in or create an account to rate titles.'}</Text>

          {onProvider ? (
            <View style={styles.providers}>
              {renderAppleButton ? (
                <View style={styles.appleButton}>{renderAppleButton(() => withProvider('apple'))}</View>
              ) : null}
              {browserProviders.filter(({ id }) => !providers || providers.includes(id)).map(({ id, label }) => (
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
          {notice ? <Text accessibilityRole="alert" style={styles.providerText}>{notice}</Text> : null}
          {showEmailLink ? (
            <>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Email me a sign-in link"
                disabled={busy !== null || !email.trim()}
                onPress={() => run('link', async () => {
                  const result = await onEmailLink(email.trim());
                  if (!result.error) setNotice('Check your email. Open the newest link on this device to sign in or create your account.');
                  return result;
                })}
                style={({ pressed }) => [styles.button, pressed && styles.pressed]}
              >
                {busy === 'link' ? <ActivityIndicator color={colors.navy} /> : <Text style={styles.buttonText}>Email me a sign-in link</Text>}
              </Pressable>
              <Text style={styles.or}>or use a password</Text>
            </>
          ) : null}
          <TextInput
            accessibilityLabel="Password"
            autoComplete={register ? 'new-password' : 'current-password'}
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
            accessibilityLabel={action}
            disabled={busy !== null || !email.trim() || !password}
            onPress={submit}
            style={({ pressed }) => [showEmailLink ? styles.providerButton : styles.button, pressed && styles.pressed]}
          >
            {busy === 'email' ? (
              <ActivityIndicator color={showEmailLink ? colors.ink : colors.navy} />
            ) : (
              <Text style={showEmailLink ? styles.providerText : styles.buttonText}>{action}</Text>
            )}
          </Pressable>
          {onSignUp ? (
            <Pressable
              accessibilityRole="button"
              disabled={busy !== null}
              onPress={() => {
                setRegister(!register);
                setError(null);
                setNotice('');
              }}
              style={styles.switchMode}
            >
              <Text style={styles.providerText}>{alternate}</Text>
            </Pressable>
          ) : null}
          {footer}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.navy },
  body: { flexGrow: 1, justifyContent: 'center', padding: space.lg, gap: space.md },
  withTabBar: { paddingBottom: 120 },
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
  switchMode: { alignItems: 'center', paddingVertical: space.md },
  pressed: { opacity: 0.85 },
  buttonText: { color: colors.navy, fontSize: 17, fontWeight: '700' },
});
