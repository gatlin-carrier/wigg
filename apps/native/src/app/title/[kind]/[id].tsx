import { useCallback, useRef, useState } from 'react';
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import type { TitleKind } from '@shared/titles/titleDetails';
import { loadClickSummary, loadTitle } from '@/lib/titles';
import { TitleScreen } from '@/screens/TitleScreen';

const KINDS: readonly TitleKind[] = ['game', 'movie', 'tv', 'book'];

export default function TitleRoute() {
  const router = useRouter();
  const { kind, id } = useLocalSearchParams<{ kind: string; id: string }>();
  const titleKind: TitleKind = KINDS.includes(kind as TitleKind) ? (kind as TitleKind) : 'movie';
  const load = useCallback(() => loadTitle(titleKind, id ?? ''), [titleKind, id]);

  // Read the answer again on return from rating, so a new answer shows.
  const [refreshKey, setRefreshKey] = useState(0);
  const seen = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (seen.current) setRefreshKey((n) => n + 1);
      seen.current = true;
    }, [])
  );

  return (
    <>
      <Stack.Screen options={{ title: '' }} />
      <TitleScreen
        loadDetails={load}
        loadSummary={loadClickSummary}
        refreshKey={refreshKey}
        onRate={() => router.push({ pathname: '/rate/[kind]/[id]', params: { kind: titleKind, id: id ?? '' } })}
      />
    </>
  );
}
