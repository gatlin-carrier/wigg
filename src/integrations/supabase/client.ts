import { createWiggClient } from '@shared/supabase/createWiggClient';
import { supabaseConfig } from './config';

// The website's client. The phone app makes its own with createWiggClient.
export const supabase = createWiggClient({
  url: supabaseConfig.url,
  anonKey: supabaseConfig.anonKey,
  storage: localStorage,
});
