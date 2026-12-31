import { Pressable, StyleSheet, Text } from 'react-native';
import { colors, space } from '@/theme';

interface Props {
  label: string;
  active?: boolean;
  onPress: () => void;
}

/** A pill for one choice among a few, like the 2.0 site's PillLink. */
export function Chip({ label, active = false, onPress }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
      hitSlop={6}
      onPress={onPress}
      style={({ pressed }) => [styles.chip, active && styles.active, pressed && styles.pressed]}
    >
      <Text style={[styles.label, active && styles.activeLabel]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    borderColor: 'rgba(247, 242, 232, 0.25)',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: space.md,
    minHeight: 40,
    justifyContent: 'center',
  },
  active: { backgroundColor: colors.yellow, borderColor: colors.yellow },
  pressed: { opacity: 0.8 },
  label: { color: colors.ink, fontSize: 15, fontWeight: '500' },
  activeLabel: { color: colors.navy, fontWeight: '700' },
});
