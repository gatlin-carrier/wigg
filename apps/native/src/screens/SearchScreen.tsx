import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { TYPE_LABELS, type SearchResultItem } from '@shared/search/rankSearchResults';
import type { TitleFilter } from '@shared/search/searchTitles';
import { Chip } from '@/components/wigg2/Chip';
import { SearchBox } from '@/components/wigg2/SearchBox';
import { FILTERS } from '@/search/filters';
import { useTitleSearch, type SearchTitles } from '@/search/useTitleSearch';
import { colors, space } from '@/theme';

interface Props {
  search: SearchTitles;
  /** Opens a result's title page. */
  onOpen?: (item: SearchResultItem) => void;
  initialQuery?: string;
  initialFilter?: TitleFilter;
}

const describeItem = (item: SearchResultItem) =>
  [item.title, TYPE_LABELS[item.type], item.year].filter(Boolean).join(', ');

function ResultRow({
  item,
  featured = false,
  onOpen,
}: {
  item: SearchResultItem;
  featured?: boolean;
  onOpen?: (item: SearchResultItem) => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={featured ? `Best match: ${describeItem(item)}` : describeItem(item)}
      disabled={!onOpen}
      onPress={() => onOpen?.(item)}
      style={({ pressed }) => [styles.row, featured && styles.featured, pressed && styles.pressed]}
    >
      {item.imageUrl ? (
        <Image source={{ uri: item.imageUrl }} style={featured ? styles.coverLarge : styles.cover} />
      ) : (
        <View style={[featured ? styles.coverLarge : styles.cover, styles.noCover]} />
      )}
      <View style={styles.rowText}>
        <Text style={featured ? styles.featuredTitle : styles.title} numberOfLines={2}>
          {item.title}
        </Text>
        <Text style={styles.meta}>
          {[TYPE_LABELS[item.type], item.year, item.providerLabel].filter(Boolean).join(' · ')}
        </Text>
      </View>
    </Pressable>
  );
}

export function SearchScreen({ search, onOpen, initialQuery = '', initialFilter = 'all' }: Props) {
  const [input, setInput] = useState(initialQuery);
  const [query, setQuery] = useState(initialQuery);
  const [filter, setFilter] = useState<TitleFilter>(initialFilter);
  const { state, retry } = useTitleSearch(search, query, filter);

  // Home can open this tab with a new search or category.
  useEffect(() => {
    setInput(initialQuery);
    setQuery(initialQuery);
  }, [initialQuery]);
  useEffect(() => setFilter(initialFilter), [initialFilter]);

  const items = state.status === 'done' ? state.items : [];
  const [best, ...others] = items;

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <FlatList
        data={others}
        keyExtractor={(item) => item.url}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.content}
        renderItem={({ item }) => <ResultRow item={item} onOpen={onOpen} />}
        ItemSeparatorComponent={() => <View style={{ height: space.sm }} />}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text accessibilityRole="header" style={styles.heading}>
              {query.trim() ? `Results for "${query.trim()}"` : 'Search WIGG'}
            </Text>
            <SearchBox
              value={input}
              onChange={setInput}
              onSubmit={() => setQuery(input)}
              autoFocus={!initialQuery}
            />
            <View style={styles.filters}>
              {FILTERS.map((f) => (
                <Chip key={f.value} label={f.label} active={f.value === filter} onPress={() => setFilter(f.value)} />
              ))}
            </View>

            {state.status === 'idle' && (
              <Text style={styles.note}>Type a game, show, movie or book to see when people say it gets good.</Text>
            )}
            {state.status === 'loading' && (
              <View accessibilityRole="progressbar" accessibilityLabel={`Searching for ${query.trim()}`} style={styles.loading}>
                <ActivityIndicator color={colors.yellow} />
              </View>
            )}
            {state.status === 'done' && items.length === 0 && state.failedCount > 0 && (
              <View accessibilityRole="alert" style={styles.panel}>
                <Text style={styles.panelTitle}>We couldn't load search results right now.</Text>
                <Text style={styles.note}>A search source didn't respond. Check your connection and try again.</Text>
                <Pressable accessibilityRole="button" onPress={retry} style={styles.retry}>
                  <Text style={styles.retryText}>Try again</Text>
                </Pressable>
              </View>
            )}
            {state.status === 'done' && items.length === 0 && state.failedCount === 0 && (
              <View style={styles.panel}>
                <Text style={styles.panelTitle}>{`No results for "${query.trim()}"`}</Text>
                <Text style={styles.note}>Check the spelling or try a shorter title, or pick another type.</Text>
              </View>
            )}
            {best && (
              <View style={styles.section}>
                <Text style={styles.sectionLabel}>BEST MATCH</Text>
                <ResultRow item={best} featured onOpen={onOpen} />
              </View>
            )}
            {others.length > 0 && <Text style={styles.moreLabel}>More results</Text>}
          </View>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.navy },
  content: { padding: space.md, paddingBottom: space.xl },
  header: { gap: space.md, marginBottom: space.sm },
  heading: { color: colors.ink, fontSize: 28, fontWeight: '700' },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  note: { color: colors.ink, opacity: 0.75, fontSize: 15, lineHeight: 21 },
  loading: { paddingVertical: space.lg },
  panel: { backgroundColor: colors.field, borderRadius: 16, padding: space.md, gap: space.sm },
  panelTitle: { color: colors.ink, fontSize: 17, fontWeight: '600' },
  retry: { alignSelf: 'flex-start', backgroundColor: colors.yellow, borderRadius: 10, paddingHorizontal: space.md, paddingVertical: 12 },
  retryText: { color: colors.navy, fontWeight: '700', fontSize: 16 },
  section: { gap: space.sm },
  sectionLabel: { color: colors.ink, opacity: 0.7, fontSize: 12, letterSpacing: 2.4, fontFamily: 'Courier' },
  moreLabel: { color: colors.ink, fontSize: 16, fontWeight: '500', marginTop: space.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.sm + 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(247, 242, 232, 0.15)',
    backgroundColor: colors.field,
  },
  pressed: { opacity: 0.85 },
  featured: { borderColor: colors.ink, borderRightWidth: 4, borderBottomWidth: 4, borderRightColor: colors.pink, borderBottomColor: colors.pink, padding: space.md },
  cover: { width: 48, height: 64, borderRadius: 4 },
  coverLarge: { width: 80, height: 112, borderRadius: 8 },
  noCover: { backgroundColor: 'rgba(247, 242, 232, 0.08)' },
  rowText: { flex: 1, gap: 4 },
  title: { color: colors.ink, fontSize: 16, fontWeight: '600' },
  featuredTitle: { color: colors.ink, fontSize: 24, fontWeight: '700' },
  meta: { color: colors.ink, opacity: 0.7, fontSize: 13, fontFamily: 'Courier' },
});
