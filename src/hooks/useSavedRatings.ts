import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { toSavedRating, type SavedRating } from '@/lib/wigg/savedRatings';

/** The ratings the signed-in person has saved for a title, from its start to its end. */
export function useSavedRatings(mediaId: string | undefined) {
  const { user } = useAuth();

  return useQuery({
    queryKey: ['saved-ratings', mediaId, user?.id],
    queryFn: async (): Promise<SavedRating[]> => {
      if (!mediaId || !user) return [];
      const { data, error } = await supabase
        .from('wigg_points')
        .select('id, tags, reason_short, unit_kind, unit_season, unit_number')
        .eq('media_id', mediaId)
        .eq('user_id', user.id)
        .order('pos_value', { ascending: true });
      if (error) throw error;
      return data.map(toSavedRating).filter((rating) => rating !== null);
    },
    enabled: !!mediaId && !!user,
  });
}
