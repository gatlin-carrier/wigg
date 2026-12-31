import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, space } from '@/theme';

/** A screen that names what it will hold, until that screen is built. */
export function Placeholder({ title, comingNext }: { title: string; comingNext: string }) {
  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <View style={styles.body}>
        <Text accessibilityRole="header" style={styles.title}>
          {title}
        </Text>
        <Text style={styles.text}>{comingNext}</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.navy },
  body: { padding: space.lg, gap: space.sm },
  title: { color: colors.ink, fontSize: 32, fontWeight: '700' },
  text: { color: colors.ink, fontSize: 16, opacity: 0.8 },
});
