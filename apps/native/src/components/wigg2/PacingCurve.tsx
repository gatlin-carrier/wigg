import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop } from 'react-native-svg';
import { colors } from '@/theme';

const TICKS = Array.from({ length: 25 }, (_, i) => 4 + i * (472 / 24));

/** The decorative "slow part, then the turn" curve from the 2.0 home page. */
export function PacingCurve() {
  return (
    <View accessible={false} importantForAccessibility="no-hide-descendants" style={styles.wrap}>
      <Svg viewBox="0 0 480 56" width="100%" height={48}>
        <Defs>
          <LinearGradient id="wigg-curve" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0%" stopColor={colors.ink} stopOpacity={0.5} />
            <Stop offset="44%" stopColor={colors.pink} />
            <Stop offset="100%" stopColor={colors.yellow} />
          </LinearGradient>
        </Defs>
        <Line x1={4} y1={50} x2={476} y2={50} stroke={colors.ink} strokeOpacity={0.1} strokeWidth={1} />
        {TICKS.map((x, i) => (
          <Line key={i} x1={x} y1={i % 4 === 0 ? 46 : 48} x2={x} y2={50} stroke={colors.ink} strokeOpacity={0.15} strokeWidth={1} />
        ))}
        <Path
          d="M 4 48 C 95 49, 175 47, 232 42 C 282 37, 312 14, 366 10 C 405 7, 442 6, 476 6"
          stroke="url(#wigg-curve)"
          strokeWidth={2.5}
          strokeLinecap="round"
          fill="none"
        />
        <Circle cx={236} cy={41.4} r={7} fill={colors.yellow} stroke={colors.ink} strokeWidth={2} />
        <Circle cx={236} cy={41.4} r={2.5} fill={colors.navy} />
      </Svg>
      <View style={styles.labels}>
        <Text style={styles.label}>THE SLOW PART</Text>
        <Text style={[styles.label, styles.turn]}>THE TURN</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: '100%' },
  labels: { flexDirection: 'row', marginTop: 4 },
  label: { color: colors.ink, opacity: 0.7, fontSize: 10, letterSpacing: 1.4, fontFamily: 'Courier', width: '49%' },
  turn: { color: colors.pink, opacity: 1 },
});
