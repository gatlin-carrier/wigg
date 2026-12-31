import { StyleSheet, Text, View } from 'react-native';
import { CLICK_AUDIENCE } from '@shared/wigg/clickAnswerText';
import type { ClickSummary } from '@shared/wigg/clickSummary';
import { colors, space } from '@/theme';

/** The seven ranges as bars, the answer's in pink, as on wigg.app's 2.0 pages. */
export function ClickRanges({ summary }: { summary: ClickSummary }) {
  const most = Math.max(1, ...summary.buckets.map((b) => b.count));
  return (
    <View accessibilityLabel={`When it clicked for ${CLICK_AUDIENCE[summary.scale].noun}s`} style={styles.chart}>
      {summary.buckets.map((bucket) => {
        const isAnswer = bucket.id === summary.bucketId;
        const height = bucket.count === 0 ? 6 : Math.max(10, Math.round((bucket.count / most) * 100));
        return (
          <View
            key={bucket.id}
            accessible
            accessibilityLabel={`${bucket.label}: ${bucket.count}`}
            style={styles.column}
          >
            {bucket.count > 0 && <Text style={styles.count}>{bucket.count}</Text>}
            <View
              style={[
                styles.bar,
                { height: bucket.count === 0 ? 6 : `${height}%` },
                bucket.count === 0 ? styles.empty : isAnswer ? styles.answer : styles.filled,
              ]}
            />
            <Text style={[styles.tick, isAnswer && styles.answerTick]}>{bucket.short}</Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  chart: { flexDirection: 'row', alignItems: 'flex-end', height: 150, gap: space.sm, marginTop: space.md },
  column: { flex: 1, height: '100%', alignItems: 'center', justifyContent: 'flex-end', gap: 4 },
  count: { color: colors.ink, fontSize: 12, fontWeight: '700', fontFamily: 'Courier' },
  bar: { width: '100%', borderTopLeftRadius: 8, borderTopRightRadius: 8, borderBottomLeftRadius: 2, borderBottomRightRadius: 2 },
  empty: { backgroundColor: 'rgba(247, 242, 232, 0.12)' },
  filled: { backgroundColor: colors.ink },
  answer: { backgroundColor: colors.pink },
  tick: { color: colors.ink, opacity: 0.7, fontSize: 10, fontFamily: 'Courier' },
  answerTick: { opacity: 1, fontWeight: '700' },
});
