import { StyleSheet, Text } from 'react-native';
import { colors } from '@/theme';

/** WIGG in mono capitals. */
export function Wordmark() {
  return (
    <Text accessibilityRole="header" accessibilityLabel="WIGG" style={styles.mark}>
      WIGG
    </Text>
  );
}

const styles = StyleSheet.create({
  mark: { color: colors.ink, fontFamily: 'Courier', fontWeight: '700', fontSize: 20, letterSpacing: 4 },
});
