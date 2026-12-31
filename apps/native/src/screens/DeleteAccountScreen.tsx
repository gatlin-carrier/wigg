import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, space } from '@/theme';

interface Props {
  email?: string | null;
  onDelete: () => Promise<{ error: string | null }>;
  onCancel: () => void;
}

const removed = ['Your profile', 'Your ratings and when-it-clicked answers', 'Your lists, follows, likes and comments', 'Your notifications'];

// Apple and Google Play ask that people can delete their account from inside the app.
// Two presses: one to ask, one to confirm, so nobody loses their account by a slip.
export function DeleteAccountScreen({ email, onDelete, onCancel }: Props) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const remove = async () => {
    setBusy(true);
    setError(null);
    const result = await onDelete();
    setBusy(false);
    // On success the app signs out, so this screen goes away by itself.
    if (result.error) setError(result.error);
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.body}>
      <Text accessibilityRole="header" style={styles.title}>
        Delete your account
      </Text>
      <Text style={styles.text}>
        {email ? `This deletes the WIGG account for ${email} ` : 'This deletes your WIGG account '}
        on the phone app and on wigg.app. It can't be undone. These go with it:
      </Text>
      <View style={styles.list}>
        {removed.map((item) => (
          <Text key={item} style={styles.text}>
            • {item}
          </Text>
        ))}
      </View>

      {error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      ) : null}

      {confirming ? (
        <View style={styles.confirm}>
          <Text style={styles.text}>Are you sure? Your account and everything above are deleted right away.</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Yes, delete my account"
            disabled={busy}
            onPress={remove}
            style={({ pressed }) => [styles.danger, pressed && styles.pressed]}
          >
            {busy ? <ActivityIndicator color={colors.navy} /> : <Text style={styles.dangerText}>Yes, delete my account</Text>}
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Keep my account"
            disabled={busy}
            onPress={onCancel}
            style={styles.secondary}
          >
            <Text style={styles.secondaryText}>Keep my account</Text>
          </Pressable>
        </View>
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Delete account"
          onPress={() => setConfirming(true)}
          style={({ pressed }) => [styles.secondary, styles.dangerOutline, pressed && styles.pressed]}
        >
          <Text style={[styles.secondaryText, styles.dangerOutlineText]}>Delete account</Text>
        </Pressable>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.navy },
  body: { padding: space.lg, gap: space.md },
  title: { color: colors.ink, fontSize: 28, fontWeight: '700' },
  text: { color: colors.ink, fontSize: 16, lineHeight: 23 },
  list: { gap: space.xs, paddingLeft: space.sm },
  confirm: { gap: space.md, marginTop: space.sm },
  error: { color: colors.pink, fontSize: 15 },
  danger: { backgroundColor: colors.pink, borderRadius: 8, paddingVertical: 16, alignItems: 'center' },
  dangerText: { color: colors.navy, fontSize: 17, fontWeight: '700' },
  secondary: { borderColor: colors.ink, borderWidth: 1, borderRadius: 8, paddingVertical: 14, alignItems: 'center' },
  secondaryText: { color: colors.ink, fontSize: 16, fontWeight: '600' },
  dangerOutline: { borderColor: colors.pink },
  dangerOutlineText: { color: colors.pink },
  pressed: { opacity: 0.85 },
});
