import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Image, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { formatRating10 } from '@shared/ratings/ratings';
import type { TitleDetails } from '@shared/titles/titleDetails';
import { CLICK_AUDIENCE, describeClickAnswer } from '@shared/wigg/clickAnswerText';
import type { ClickSummary } from '@shared/wigg/clickSummary';
import { ClickRanges } from '@/components/wigg2/ClickRanges';
import { Highlight } from '@/components/wigg2/Highlight';
import { colors, space } from '@/theme';

interface Props {
  loadDetails: () => Promise<TitleDetails>;
  loadSummary: (details: TitleDetails) => Promise<ClickSummary>;
  /** Opens "When did it click for you?". */
  onRate?: (details: TitleDetails) => void;
  /** Changes when the screen comes back into view, to read the answer again. */
  refreshKey?: number;
}

const KIND_WORDS: Record<TitleDetails['kind'], { label: string; about: string; noun: string }> = {
  game: { label: 'Game', about: 'About this game', noun: 'game' },
  movie: { label: 'Movie', about: 'About this movie', noun: 'movie' },
  tv: { label: 'TV', about: 'About this show', noun: 'show' },
  book: { label: 'Book', about: 'About this book', noun: 'book' },
};

type Load<T> = { status: 'loading' } | { status: 'error' } | { status: 'done'; value: T };

function useLoad<T>(load: (() => Promise<T>) | null) {
  const [state, setState] = useState<Load<T>>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!load) return;
    let current = true;
    setState({ status: 'loading' });
    load()
      .then((value) => current && setState({ status: 'done', value }))
      .catch(() => current && setState({ status: 'error' }));
    return () => {
      current = false;
    };
  }, [load, attempt]);
  return { state, retry: useCallback(() => setAttempt((n) => n + 1), []) };
}

function RetryPanel({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <View accessibilityRole="alert" style={styles.panel}>
      <Text style={styles.panelTitle}>{message}</Text>
      <Text style={styles.muted}>Check your connection and try again.</Text>
      <Pressable accessibilityRole="button" onPress={onRetry} style={styles.retry}>
        <Text style={styles.retryText}>Try again</Text>
      </Pressable>
    </View>
  );
}

function Answer({ summary }: { summary: ClickSummary }) {
  const text = describeClickAnswer(summary);
  return (
    <View style={{ gap: space.sm }}>
      {text.isAnswer ? (
        <Text style={styles.answerLine}>
          <Highlight>{text.headline}</Highlight>
        </Text>
      ) : (
        <Text style={styles.answerLine}>{text.headline}</Text>
      )}
      <Text style={styles.muted}>{text.detail}</Text>
      {text.showRanges && <ClickRanges summary={summary} />}
      {text.others && <Text style={styles.muted}>{text.others}</Text>}
    </View>
  );
}

/** A title's 2.0 page: when it gets good first, then what it is. */
export function TitleScreen({ loadDetails, loadSummary, onRate, refreshKey = 0 }: Props) {
  const details = useLoad(loadDetails);
  const loaded = details.state.status === 'done' ? details.state.value : null;
  // refreshKey reads the answer again after rating, so a new answer shows on return.
  const summaryLoader = useCallback(() => loadSummary(loaded!), [loadSummary, loaded, refreshKey]);
  const summary = useLoad(loaded ? summaryLoader : null);

  if (details.state.status === 'loading') {
    return (
      <View accessibilityRole="progressbar" style={[styles.screen, styles.center]}>
        <ActivityIndicator color={colors.yellow} />
      </View>
    );
  }
  if (details.state.status === 'error' || !loaded) {
    return (
      <View style={[styles.screen, styles.body]}>
        <RetryPanel message="We couldn't load this title" onRetry={details.retry} />
      </View>
    );
  }

  const words = KIND_WORDS[loaded.kind];
  const meta = [words.label, loaded.year, loaded.length].filter(Boolean).join(' · ');

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.body}>
      <View style={styles.header}>
        {loaded.cover ? (
          <Image source={{ uri: loaded.cover }} style={styles.cover} accessibilityIgnoresInvertColors />
        ) : (
          <View style={[styles.cover, styles.noCover]} />
        )}
        <View style={styles.headerText}>
          <Text style={styles.meta}>{meta.toUpperCase()}</Text>
          <Text accessibilityRole="header" style={styles.title}>
            {loaded.title}
          </Text>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardLabel}>WHEN DOES IT GET GOOD?</Text>
        {summary.state.status === 'loading' && (
          <View accessibilityLabel={`Loading what ${CLICK_AUDIENCE[loaded.kind].noun}s said`} style={{ paddingVertical: space.md }}>
            <ActivityIndicator color={colors.yellow} />
          </View>
        )}
        {summary.state.status === 'error' && (
          <RetryPanel message={`We couldn't load what ${CLICK_AUDIENCE[loaded.kind].noun}s said.`} onRetry={summary.retry} />
        )}
        {summary.state.status === 'done' && <Answer summary={summary.state.value} />}
        {onRate && (
          <Pressable accessibilityRole="button" onPress={() => onRate(loaded)} style={styles.cta}>
            <Text style={styles.ctaText}>When did it click for you?</Text>
          </Pressable>
        )}
      </View>

      <View style={styles.about}>
        <Text accessibilityRole="header" style={styles.aboutTitle}>
          {words.about}
        </Text>
        {loaded.overview && <Text style={styles.overview}>{loaded.overview}</Text>}
        {loaded.genres.length > 0 && (
          <View style={styles.genres}>
            {loaded.genres.map((genre) => (
              <Text key={genre} style={styles.genre}>
                {genre}
              </Text>
            ))}
          </View>
        )}
        {loaded.score && (
          <View>
            <Text style={styles.scoreLabel}>{loaded.score.label}</Text>
            <Text style={styles.score}>{`${formatRating10(loaded.score.value10)}/10`}</Text>
          </View>
        )}
        {loaded.link && (
          <Text accessibilityRole="link" onPress={() => Linking.openURL(loaded.link!.url)} style={styles.link}>
            {loaded.link.label}
          </Text>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.navy },
  center: { alignItems: 'center', justifyContent: 'center' },
  body: { padding: space.md, paddingBottom: space.xl, gap: space.lg },
  header: { flexDirection: 'row', gap: space.md, alignItems: 'flex-start' },
  cover: { width: 96, height: 128, borderRadius: 12, borderWidth: 2, borderColor: colors.ink },
  noCover: { backgroundColor: 'rgba(247, 242, 232, 0.08)' },
  headerText: { flex: 1, gap: 4, paddingTop: 4 },
  meta: { color: colors.ink, opacity: 0.7, fontSize: 12, letterSpacing: 1.2, fontFamily: 'Courier' },
  title: { color: colors.ink, fontSize: 30, lineHeight: 34, fontWeight: '700' },
  card: {
    backgroundColor: colors.field,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: colors.ink,
    borderRightWidth: 4,
    borderBottomWidth: 4,
    borderRightColor: colors.pink,
    borderBottomColor: colors.pink,
    padding: space.md + 4,
    gap: space.sm,
  },
  cardLabel: { color: colors.ink, opacity: 0.7, fontSize: 12, letterSpacing: 1.4, fontFamily: 'Courier' },
  answerLine: { color: colors.ink, fontSize: 34, lineHeight: 40, fontWeight: '700' },
  muted: { color: colors.ink, opacity: 0.75, fontSize: 14, lineHeight: 20 },
  panel: { gap: space.sm },
  panelTitle: { color: colors.ink, fontSize: 17, fontWeight: '600' },
  retry: { alignSelf: 'flex-start', borderColor: colors.ink, borderWidth: 1, borderRadius: 10, paddingHorizontal: space.md, paddingVertical: 12 },
  retryText: { color: colors.ink, fontWeight: '600', fontSize: 15 },
  about: { gap: space.sm + 4 },
  aboutTitle: { color: colors.ink, fontSize: 17, fontWeight: '600' },
  overview: { color: colors.ink, opacity: 0.8, fontSize: 15, lineHeight: 22 },
  genres: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  genre: {
    color: colors.ink,
    fontSize: 13,
    borderColor: 'rgba(247, 242, 232, 0.25)',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
    overflow: 'hidden',
  },
  scoreLabel: { color: colors.ink, opacity: 0.7, fontSize: 12 },
  score: { color: colors.ink, fontSize: 16, fontWeight: '600' },
  cta: { backgroundColor: colors.yellow, borderRadius: 10, paddingVertical: 16, alignItems: 'center', marginTop: space.md },
  ctaText: { color: colors.navy, fontSize: 17, fontWeight: '700' },
  link: { color: colors.yellow, fontSize: 15, textDecorationLine: 'underline', paddingVertical: 8 },
});
