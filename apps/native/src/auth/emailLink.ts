import AsyncStorage from '@react-native-async-storage/async-storage';
import type { TitleKind } from '@shared/titles/titleDetails';

export const emailRedirectTo = 'wigg://auth-callback';
export type PendingRating = { kind: TitleKind; id: string };

const pendingKey = 'wigg.pendingRating';

// A mail app may open WIGG in a new process. Keep the title locally, never in the emailed URL.
export async function rememberRating(rating?: PendingRating) {
  if (rating) {
    await AsyncStorage.setItem(pendingKey, JSON.stringify({ ...rating, requestedAt: Date.now() }));
  } else {
    await AsyncStorage.removeItem(pendingKey);
  }
}

export async function takePendingRating(): Promise<PendingRating | null> {
  const saved = await AsyncStorage.getItem(pendingKey);
  await AsyncStorage.removeItem(pendingKey);
  if (!saved) return null;
  try {
    const { kind, id, requestedAt } = JSON.parse(saved);
    if (typeof requestedAt !== 'number' || Date.now() - requestedAt > 60 * 60 * 1000) return null;
    if (typeof id !== 'string') return null;
    if (kind === 'book' && /^(?:\/works\/)?OL\d+W$/.test(id)) return { kind, id };
    if ((kind === 'game' || kind === 'movie' || kind === 'tv') && /^\d+$/.test(id)) return { kind, id };
  } catch {
    // Unreadable or obsolete app data should never prevent sign-in.
  }
  return null;
}
