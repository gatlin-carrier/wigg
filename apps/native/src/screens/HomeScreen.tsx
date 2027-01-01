import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { TitleFilter } from '@shared/search/searchTitles';
import { Chip } from '@/components/wigg2/Chip';
import { Highlight } from '@/components/wigg2/Highlight';
import { PacingCurve } from '@/components/wigg2/PacingCurve';
import { SearchBox } from '@/components/wigg2/SearchBox';
import { Wordmark } from '@/components/wigg2/Wordmark';
import { FILTERS } from '@/search/filters';
import { colors, space } from '@/theme';

interface Props {
  onSearch: (search: { query: string; filter: TitleFilter }) => void;
}

const CATEGORIES = FILTERS.filter((f) => f.value !== 'all');

/** The 2.0 home: one question, one search box and the category shortcuts. */
export function HomeScreen({ onSearch }: Props) {
  const [query, setQuery] = useState('');

  const submit = () => {
    if (!query.trim()) return;
    onSearch({ query: query.trim(), filter: 'all' });
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <View style={styles.topBar}>
        <Wordmark />
      </View>
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <View style={styles.eyebrowRow}>
          <View style={styles.dot} />
          <Text style={styles.eyebrow}>COMMUNITY PACING INDEX</Text>
        </View>
        <Text accessibilityRole="header" accessibilityLabel="When does it get good?" style={styles.heading}>
          When does it{'\n'}<Highlight>get good?</Highlight>
        </Text>
        <Text style={styles.lead}>Find out when a game, show, movie, or book starts to click.</Text>

        <PacingCurve />

        <SearchBox value={query} onChange={setQuery} onSubmit={submit} />

        <View style={styles.categories}>
          {CATEGORIES.map((c) => (
            <Chip key={c.value} label={c.label} onPress={() => onSearch({ query: '', filter: c.value })} />
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.navy },
  topBar: {
    paddingHorizontal: space.md,
    paddingVertical: space.sm + 4,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(247, 242, 232, 0.05)',
  },
  body: { flexGrow: 1, justifyContent: 'center', padding: space.lg, paddingBottom: 108, gap: space.md },
  eyebrowRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.yellow },
  eyebrow: { color: colors.ink, opacity: 0.7, fontSize: 11, letterSpacing: 2.2, fontFamily: 'Courier' },
  heading: { color: colors.ink, fontSize: 44, lineHeight: 48, fontWeight: '700', textAlign: 'center', letterSpacing: -0.8 },
  lead: { color: colors.ink, opacity: 0.8, fontSize: 17, lineHeight: 23, maxWidth: 310, alignSelf: 'center', textAlign: 'center' },
  categories: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: space.sm },
});
