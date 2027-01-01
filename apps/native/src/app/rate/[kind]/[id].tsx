import { useCallback } from 'react';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { saveClickAnswer, type SaveClickAnswerParams } from '@shared/rating/saveClickAnswer';
import type { TitleKind } from '@shared/titles/titleDetails';
import { AccountAccess } from '@/auth/AccountAccess';
import { useAuth } from '@/auth/AuthProvider';
import { supabase } from '@/lib/supabase';
import { loadTitle } from '@/lib/titles';
import { RateScreen } from '@/screens/RateScreen';

const KINDS: readonly TitleKind[] = ['game', 'movie', 'tv', 'book'];

export default function RateRoute() {
  const router = useRouter();
  const { session } = useAuth();
  const { kind, id } = useLocalSearchParams<{ kind: string; id: string }>();
  const titleKind: TitleKind = KINDS.includes(kind as TitleKind) ? (kind as TitleKind) : 'movie';
  const load = useCallback(() => loadTitle(titleKind, id ?? ''), [titleKind, id]);
  // Saves to the same tables as wigg.app's 2.0 rating, as the signed-in person.
  const save = useCallback((params: SaveClickAnswerParams) => saveClickAnswer(supabase, params), []);

  return (
    <>
      <Stack.Screen options={{ title: '' }} />
      {session ? (
        <RateScreen
          loadDetails={load}
          userId={session.user.id}
          save={save}
          onDone={() => router.dismissTo({ pathname: '/title/[kind]/[id]', params: { kind: titleKind, id } })}
        />
      ) : (
        <AccountAccess prompt="Sign in or create an account to rate this title." rating={{ kind: titleKind, id }} />
      )}
    </>
  );
}
