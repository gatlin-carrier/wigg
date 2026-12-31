import { StyleSheet, Text, type TextStyle } from 'react-native';
import { colors } from '@/theme';

/** The yellow highlighter behind a few words, as on the 2.0 site. */
export function Highlight({ children, style }: { children: string; style?: TextStyle }) {
  return <Text style={[styles.mark, style]}>{` ${children} `}</Text>;
}

const styles = StyleSheet.create({
  mark: { backgroundColor: colors.yellow, color: colors.navy },
});
