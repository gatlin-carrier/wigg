import { useCallback } from 'react';
import { Stack, useLocalSearchParams } from 'expo-router';
import type { TitleKind } from '@shared/titles/titleDetails';
import { loadClickSummary, loadTitle } from '@/lib/titles';
import { TitleScreen } from '@/screens/TitleScreen';

const KINDS: readonly TitleKind[] = ['game', 'movie', 'tv', 'book'];

export default function TitleRoute() {
  const { kind, id } = useLocalSearchParams<{ kind: string; id: string }>();
  const titleKind: TitleKind = KINDS.includes(kind as TitleKind) ? (kind as TitleKind) : 'movie';
  const load = useCallback(() => loadTitle(titleKind, id ?? ''), [titleKind, id]);

  return (
    <>
      <Stack.Screen options={{ title: '' }} />
      <TitleScreen loadDetails={load} loadSummary={loadClickSummary} />
    </>
  );
}
