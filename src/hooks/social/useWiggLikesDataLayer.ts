import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { socialClient } from '../../data/clients/socialClient';
import { useAuth } from '../useAuth';

export const useWiggLikesDataLayer = (pointId: string, options: { enabled?: boolean } = {}) => {
  const { enabled = true } = options;
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const likeCountQuery = useQuery({
    queryKey: ['likeCount', pointId],
    queryFn: () => socialClient.getLikeCount(pointId),
    enabled: enabled && !!pointId
  });

  const hasUserLikedQuery = useQuery({
    queryKey: ['hasUserLiked', pointId, user?.id],
    queryFn: () => socialClient.hasUserLiked(pointId, user?.id || ''),
    enabled: enabled && !!pointId && !!user
  });

  const toggleLikeMutation = useMutation({
    mutationFn: async () => {
      const isLiked = hasUserLikedQuery.data?.success ? hasUserLikedQuery.data.data : false;
      await socialClient.toggleLike({ pointId, userId: user?.id || '', isLiked });
    }
  });

  return {
    liked: hasUserLikedQuery.data?.success ? hasUserLikedQuery.data.data : false,
    count: likeCountQuery.data?.success ? likeCountQuery.data.data : 0,
    loading: likeCountQuery.isLoading || hasUserLikedQuery.isLoading,
    toggleLike: () => toggleLikeMutation.mutate(),
    refreshCount: () => queryClient.invalidateQueries({ queryKey: ['likeCount', pointId] })
  };
};