import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { takePendingRating } from '@/auth/emailLink';
import { supabase } from '@/lib/supabase';
import { colors, space } from '@/theme';

export default function AuthCallbackRoute() {
  const { code } = useLocalSearchParams<{ code?: string }>();
  const router = useRouter();
  const [failed, setFailed] = useState(false);
  const exchange = useRef<{ code: string; result: Promise<boolean> } | null>(null);
  useEffect(() => {
    let active = true;
    async function finish() {
      if (typeof code !== 'string' || !code) return setFailed(true);
      setFailed(false);
      // A one-time code can only be exchanged once, even if React restarts the effect.
      if (exchange.current?.code !== code) {
        const result = supabase.auth.exchangeCodeForSession(code)
          .then(({ data }) => !!data.session)
          .catch(() => false);
        exchange.current = { code, result };
      }
      const signedIn = await exchange.current.result;
      if (!active) return;
      if (!signedIn) return setFailed(true);
      const rating = await takePendingRating().catch(() => null);
      if (!active) return;
      if (rating) router.dismissTo({ pathname: '/rate/[kind]/[id]', params: rating });
      else router.replace('/profile');
    }
    void finish();
    return () => { active = false; };
  }, [code, router]);

  return (
    <View style={styles.screen}>
      {failed ? (
        <>
          <Text accessibilityRole="header" style={styles.heading}>Couldn’t sign in</Text>
          <Text accessibilityRole="alert" style={styles.body}>
            This link may have expired or already been used. Request a new one and open it on this device.
          </Text>
          <Pressable accessibilityRole="button" onPress={() => router.replace('/profile')} style={styles.action}>
            <Text style={styles.label}>Request a new link</Text>
          </Pressable>
        </>
      ) : <ActivityIndicator color={colors.yellow} accessibilityLabel="Signing in" />}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, justifyContent: 'center', padding: space.lg, gap: space.md },
  heading: { color: colors.ink, fontSize: 28, fontWeight: '700' },
  body: { color: colors.ink, fontSize: 17, lineHeight: 24 },
  action: { backgroundColor: colors.yellow, borderRadius: 8, padding: space.md, alignItems: 'center' },
  label: { color: colors.navy, fontSize: 17, fontWeight: '700' },
});
