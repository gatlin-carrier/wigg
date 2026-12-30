import React, { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { WiggPointCard } from '@/components/WiggPointCard';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { RefreshCw, Filter } from 'lucide-react';
import { usePageHeader } from '@/contexts/HeaderContext';
import { supabase } from '@/integrations/supabase/client';

export default function Feed({ embedded = false }: { embedded?: boolean } = {}) {
  const [mediaTypeFilter, setMediaTypeFilter] = useState<string>("all");
  const [spoilerFilter, setSpoilerFilter] = useState<string>("all");
  const [showFilters, setShowFilters] = useState(false);

  usePageHeader({
    title: "Community Feed",
    subtitle: "Latest WIGG points from the community",
    showBackButton: true,
    showHomeButton: true,
  }, { enabled: !embedded });

  const { data: wiggPoints, isLoading, error, refetch } = useQuery({
    queryKey: ['feed', 'wigg-points', mediaTypeFilter, spoilerFilter],
    queryFn: async () => {
      let query = supabase
        .from('wigg_points')
        .select(`
          id,
          pos_kind,
          pos_value,
          tags,
          reason_short,
          spoiler,
          created_at,
          media!inner(
            id,
            title,
            type,
            year
          ),
          profiles!inner(
            id,
            username
          )
        `)
        .order('created_at', { ascending: false })
        .limit(50);

      // Apply filters
      if (mediaTypeFilter !== "all") {
        query = query.eq('media.type', mediaTypeFilter as "movie" | "tv" | "anime" | "game" | "book" | "podcast");
      }
      if (spoilerFilter !== "all") {
        query = query.eq('spoiler', spoilerFilter as "0" | "1" | "2");
      }

      const { data, error } = await query;
      if (error) throw error;

      // Transform to WiggPoint format
      return data.map((point: any) => ({
        id: point.id,
        media_title: point.media.title,
        type: point.media.type,
        pos_kind: point.pos_kind,
        pos_value: point.pos_value,
        reason_short: point.reason_short,
        tags: point.tags || [],
        spoiler: point.spoiler,
        created_at: point.created_at,
        username: point.profiles?.username,
        user_id: point.profiles?.id,
      }));
    },
    staleTime: 1000 * 60 * 2, // 2 minutes
  });

  // Set up real-time subscription for new wigg points
  useEffect(() => {
    const subscription = supabase
      .channel('wigg_points_feed')
      .on('postgres_changes', 
        { event: 'INSERT', schema: 'public', table: 'wigg_points' },
        () => {
          refetch();
        }
      )
      .subscribe();

    return () => {
      subscription.unsubscribe();
    };
  }, [refetch]);

  const points = wiggPoints ?? [];

  return (
    <div className="container mx-auto px-4 py-8 max-w-3xl">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowFilters(!showFilters)}
          >
            <Filter className="h-4 w-4 mr-1" />
            Filters
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => refetch()}
            disabled={isLoading}
          >
            <RefreshCw className={`h-4 w-4 mr-1 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
        <Badge variant="secondary" className="text-xs">
          {points.length} points
        </Badge>
      </div>

      {showFilters && (
        <Card className="mb-6">
          <CardContent className="p-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-medium mb-2 block">Media Type</label>
                <Tabs value={mediaTypeFilter} onValueChange={setMediaTypeFilter}>
                  <TabsList className="grid grid-cols-4 sm:grid-cols-7 w-full h-auto">
                    <TabsTrigger value="all" className="text-xs">All</TabsTrigger>
                    <TabsTrigger value="movie" className="text-xs">Movies</TabsTrigger>
                    <TabsTrigger value="tv" className="text-xs">TV</TabsTrigger>
                    <TabsTrigger value="anime" className="text-xs">Anime</TabsTrigger>
                    <TabsTrigger value="game" className="text-xs">Games</TabsTrigger>
                    <TabsTrigger value="book" className="text-xs">Books</TabsTrigger>
                    <TabsTrigger value="podcast" className="text-xs">Podcasts</TabsTrigger>
                  </TabsList>
                </Tabs>
              </div>
              <div>
                <label className="text-xs font-medium mb-2 block">Spoiler Level</label>
                <Tabs value={spoilerFilter} onValueChange={setSpoilerFilter}>
                  <TabsList className="grid grid-cols-4 w-full">
                    <TabsTrigger value="all" className="text-xs">All</TabsTrigger>
                    <TabsTrigger value="0" className="text-xs">No Spoilers</TabsTrigger>
                    <TabsTrigger value="1" className="text-xs">Light</TabsTrigger>
                    <TabsTrigger value="2" className="text-xs">Heavy</TabsTrigger>
                  </TabsList>
                </Tabs>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {isLoading ? (
        <div className="space-y-6">
          {Array.from({ length: 5 }).map((_, i) => (
            <Card key={i} className="animate-pulse">
              <CardContent className="p-6">
                <div className="h-4 bg-muted rounded w-3/4 mb-2" />
                <div className="h-3 bg-muted rounded w-1/2" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : error ? (
        <Card>
          <CardContent className="p-6 text-center">
            <p className="text-sm text-muted-foreground mb-4">
              Failed to load community contributions. Please try again.
            </p>
            <Button onClick={() => refetch()} variant="outline" size="sm">
              <RefreshCw className="h-4 w-4 mr-1" />
              Try Again
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="space-y-6">
            {points.map((point) => (
              <WiggPointCard
                key={point.id}
                point={point}
              />
            ))}
          </div>

          {points.length === 0 && (
            <Card className="mt-8">
              <CardContent className="p-6 text-center">
                <p className="text-sm text-muted-foreground">
                  No wigg points found with current filters.
                </p>
              </CardContent>
            </Card>
          )}

          {wiggPoints && wiggPoints.length > 0 && (
            <Card className="mt-8">
              <CardContent className="p-4 text-xs text-muted-foreground text-center">
                Updates as new WIGGs come in
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
}




