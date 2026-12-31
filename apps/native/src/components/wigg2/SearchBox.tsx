import { StyleSheet, TextInput, View } from 'react-native';
import { colors, space } from '@/theme';

interface Props {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  placeholder?: string;
  autoFocus?: boolean;
}

/** The 2.0 title search: a cream-lined field on navy with the pink offset shadow. */
export function SearchBox({ value, onChange, onSubmit, placeholder = 'Search titles…', autoFocus }: Props) {
  return (
    <View style={styles.wrap}>
      <TextInput
        accessibilityLabel="Search titles"
        autoCapitalize="none"
        autoCorrect={false}
        autoFocus={autoFocus}
        clearButtonMode="while-editing"
        enterKeyHint="search"
        placeholder={placeholder}
        placeholderTextColor="rgba(247, 242, 232, 0.5)"
        returnKeyType="search"
        style={styles.input}
        value={value}
        onChangeText={onChange}
        onSubmitEditing={onSubmit}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    borderRadius: 12,
    borderColor: colors.ink,
    borderWidth: 1.5,
    borderRightWidth: 4,
    borderBottomWidth: 4,
    borderRightColor: colors.pink,
    borderBottomColor: colors.pink,
    backgroundColor: colors.field,
  },
  input: { color: colors.ink, fontSize: 17, paddingHorizontal: space.md, paddingVertical: 14, minHeight: 52 },
});
