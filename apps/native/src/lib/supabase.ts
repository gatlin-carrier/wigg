import '@/lib/nativeCrypto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState, type AppStateStatus } from 'react-native';
import { resolveSupabaseConfig } from '@shared/supabase/config';
import { createWiggClient } from '@shared/supabase/createWiggClient';
import { readSupabaseEnv } from '@/lib/supabaseEnv';

export const supabaseConfig = resolveSupabaseConfig(readSupabaseEnv(), {
  warn: (message) => console.warn(message),
});

// The native callback exchanges an email code using the verifier saved on this device.
export const supabase = createWiggClient({
  url: supabaseConfig.url,
  anonKey: supabaseConfig.anonKey,
  storage: AsyncStorage,
  detectSessionInUrl: false,
  flowType: 'pkce',
});

// Refresh the sign-in only while the app is on screen, as Supabase advises for phones.
export function syncAutoRefresh(state: AppStateStatus) {
  if (state === 'active') {
    supabase.auth.startAutoRefresh();
  } else {
    supabase.auth.stopAutoRefresh();
  }
}

AppState.addEventListener('change', syncAutoRefresh);
