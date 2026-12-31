import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { outcomeOf, type ClickAnswerChoice, type SaveClickAnswerParams } from '@shared/rating/saveClickAnswer';
import type { TitleDetails } from '@shared/titles/titleDetails';
import { clickScale, type ClickAspect } from '@shared/wigg/clickSummary';
import { Chip } from '@/components/wigg2/Chip';
import { colors, popShadow, space } from '@/theme';

interface Props {
  loadDetails: () => Promise<TitleDetails>;
  userId: string;
  save: (params: SaveClickAnswerParams) => Promise<void>;
  /** Back to the title's page once the answer is saved. */
  onDone: () => void;
}

const ASPECTS: Array<{ value: ClickAspect; label: string }> = [
  { value: 'gameplay', label: 'Gameplay' },
  { value: 'story', label: 'Story' },
  { value: 'both', label: 'Both' },
];

const SCALE_WORDS: Record<TitleDetails['kind'], { still: string; stillShort: string; audience: string }> = {
  game: { still: "I'm still playing", stillShort: 'Still playing', audience: 'player' },
  movie: { still: "I'm still watching", stillShort: 'Still watching', audience: 'viewer' },
  tv: { still: "I'm still watching", stillShort: 'Still watching', audience: 'viewer' },
  book: { still: "I'm still reading", stillShort: 'Still reading', audience: 'reader' },
};

/** The 2.0 "When did it click for you?" question, as on wigg.app. */
export function RateScreen({ loadDetails, userId, save, onDone }: Props) {
  const [details, setDetails] = useState<TitleDetails | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [aspectChoice, setAspect] = useState<ClickAspect>('both');
  const [answer, setAnswer] = useState<ClickAnswerChoice | undefined>();
  const [note, setNote] = useState('');
  const [spoiler, setSpoiler] = useState(false);
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');

  useEffect(() => {
    let current = true;
    loadDetails()
      .then((d) => current && setDetails(d))
      .catch(() => current && setLoadFailed(true));
    return () => {
      current = false;
    };
  }, [loadDetails]);

  if (loadFailed) {
    return (
      <View style={[styles.screen, styles.body]}>
        <Text accessibilityRole="alert" style={styles.title}>
          We couldn't load this title. Go back and try again.
        </Text>
      </View>
    );
  }
  if (!details) {
    return (
      <View accessibilityRole="progressbar" style={[styles.screen, styles.center]}>
        <ActivityIndicator color={colors.yellow} />
      </View>
    );
  }

  const words = SCALE_WORDS[details.kind];
  const buckets = clickScale(details.kind).buckets;
  const isGame = details.kind === 'game';
  // Movies, shows and books are rated as a whole.
  const aspect: ClickAspect = isGame ? aspectChoice : 'both';
  const picked = buckets.find((b) => b.id === answer);
  const readout = picked ? picked.label : answer === 'never' ? 'Never did' : answer ? words.stillShort : 'Pick a range';
  const outcome = answer ? outcomeOf(answer) : undefined;
  const noteLabel =
    outcome === 'never'
      ? 'Why not? (optional)'
      : outcome === 'still_playing'
        ? 'How is it going? (optional)'
        : 'Why did it click? (optional)';

  const pick = (next: ClickAnswerChoice | undefined) => {
    setAnswer(next);
    if (status === 'error') setStatus('idle');
  };

  const submit = async () => {
    if (!answer || status === 'saving') return;
    setStatus('saving');
    try {
      await save({ userId, details, aspect, answer, note, spoiler });
      setStatus('saved');
    } catch {
      setStatus('error');
    }
  };

  if (status === 'saved') {
    return (
      <View style={[styles.screen, styles.body, styles.center]}>
        <View style={styles.check}>
          <Text style={styles.checkMark}>✓</Text>
        </View>
        <Text accessibilityRole="header" style={styles.title}>
          Saved. Thanks!
        </Text>
        <Text style={[styles.muted, { textAlign: 'center' }]}>
          {`Your answer helps the next ${words.audience} know when ${details.title} gets good.`}
        </Text>
        <Pressable accessibilityRole="button" onPress={onDone} style={[styles.cta, { alignSelf: 'stretch' }]}>
          <Text style={styles.ctaText}>{`Back to ${details.title}`}</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <Text accessibilityRole="header" style={styles.title}>
          {`When did ${details.title} click for you?`}
        </Text>

        {isGame && (
          <View style={styles.group}>
            <Text style={styles.label}>What are you rating?</Text>
            <View style={styles.row}>
              {ASPECTS.map((a) => (
                <Chip key={a.value} label={a.label} active={aspectChoice === a.value} onPress={() => setAspect(a.value)} />
              ))}
            </View>
          </View>
        )}

        <View style={styles.group}>
          <Text style={styles.label}>IT CLICKED</Text>
          <Text accessibilityLiveRegion="polite" style={[styles.readout, !answer && styles.readoutEmpty]}>
            {readout}
          </Text>
          <View style={styles.stops}>
            {buckets.map((bucket) => {
              const selected = answer === bucket.id;
              return (
                <Pressable
                  key={bucket.id}
                  accessibilityRole="button"
                  accessibilityLabel={bucket.label}
                  accessibilityState={{ selected }}
                  onPress={() => pick(selected ? undefined : bucket.id)}
                  style={[styles.stop, selected && styles.stopSelected]}
                >
                  <Text style={[styles.stopText, selected && styles.stopTextSelected]}>{bucket.short}</Text>
                </Pressable>
              );
            })}
          </View>
          <View style={styles.row}>
            {(['never', 'still_playing'] as const).map((value) => (
              <Chip
                key={value}
                label={value === 'never' ? 'It never clicked' : words.still}
                active={answer === value}
                onPress={() => pick(answer === value ? undefined : value)}
              />
            ))}
          </View>
        </View>

        {answer && (
          <View style={styles.group}>
            <Text style={styles.label}>{noteLabel}</Text>
            <TextInput
              accessibilityLabel={noteLabel}
              maxLength={280}
              multiline
              placeholderTextColor="rgba(247, 242, 232, 0.5)"
              style={styles.note}
              value={note}
              onChangeText={setNote}
            />
            <View style={styles.spoilerRow}>
              <Text style={styles.muted}>Contains spoilers</Text>
              <Switch
                accessibilityLabel="Contains spoilers"
                value={spoiler}
                onValueChange={setSpoiler}
                trackColor={{ true: colors.pink, false: 'rgba(247, 242, 232, 0.25)' }}
              />
            </View>
          </View>
        )}
      </ScrollView>

      <View style={styles.footer}>
        {status === 'error' && (
          <Text accessibilityRole="alert" style={styles.error}>
            We couldn't save your answer. Check your connection and try again.
          </Text>
        )}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Save"
          accessibilityState={{ disabled: !answer || status === 'saving' }}
          disabled={!answer || status === 'saving'}
          onPress={submit}
          style={[styles.cta, (!answer || status === 'saving') && styles.ctaOff]}
        >
          <Text style={styles.ctaText}>{status === 'saving' ? 'Saving…' : 'Save'}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.navy },
  center: { alignItems: 'center', justifyContent: 'center' },
  body: { padding: space.md, gap: space.lg, paddingBottom: space.xl },
  title: { color: colors.ink, fontSize: 28, lineHeight: 34, fontWeight: '700' },
  group: { gap: space.sm + 4 },
  label: { color: colors.ink, opacity: 0.7, fontSize: 12, letterSpacing: 1.4, fontFamily: 'Courier' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  readout: { color: colors.ink, fontSize: 40, fontWeight: '700' },
  readoutEmpty: { opacity: 0.5 },
  stops: { flexDirection: 'row', gap: 6 },
  stop: {
    flex: 1,
    minHeight: 48,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(247, 242, 232, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stopSelected: { backgroundColor: colors.pink, borderColor: colors.pink },
  stopText: { color: colors.ink, fontSize: 12, fontFamily: 'Courier' },
  stopTextSelected: { color: colors.navy, fontWeight: '700' },
  note: {
    backgroundColor: colors.field,
    color: colors.ink,
    borderColor: 'rgba(247, 242, 232, 0.15)',
    borderWidth: 1,
    borderRadius: 10,
    padding: space.md,
    minHeight: 72,
    fontSize: 15,
    textAlignVertical: 'top',
  },
  spoilerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  muted: { color: colors.ink, opacity: 0.8, fontSize: 15 },
  footer: { padding: space.md, gap: space.sm, borderTopWidth: 1, borderTopColor: 'rgba(247, 242, 232, 0.08)' },
  error: { color: colors.pink, fontSize: 14 },
  cta: { ...popShadow, backgroundColor: colors.yellow, borderRadius: 10, paddingVertical: 16, alignItems: 'center' },
  ctaOff: { opacity: 0.5 },
  ctaText: { color: colors.navy, fontSize: 17, fontWeight: '700' },
  check: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 2,
    borderColor: colors.ink,
    backgroundColor: colors.yellow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkMark: { color: colors.navy, fontSize: 28, fontWeight: '700' },
});
