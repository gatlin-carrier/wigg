import type { Enums, Tables, TablesInsert } from '@/integrations/supabase/types';

// Data layer types come from the database types, so a column that doesn't exist
// is a compile error and not a failed request.
export type WiggPoint = Tables<'wigg_points'>;

export type CreateWiggPointInput = TablesInsert<'wigg_points'>;

// Input for hook consumers - they don't need to provide user_id and media_id as those are injected
export type WiggPointFormInput = Omit<CreateWiggPointInput, 'user_id' | 'media_id'>;

export type SpoilerLevel = Enums<'spoiler_level'>;
