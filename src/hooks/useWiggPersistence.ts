import { useState } from "react";
import { wiggPersistenceService } from "@/lib/api/services/wiggPersistence";
import { useAuth } from "@/hooks/useAuth";
import { describeRating, type RatedUnit } from "@/lib/wigg/unitPosition";
import { type SpoilerLevel } from "@/components/wigg/WhyTagSelector";
import { toast } from "@/hooks/use-toast";
import { type Moment } from "@/components/wigg/MomentCapture";
import { type SwipeValue } from "@/components/wigg/SwipeRating";
import { type MediaSearchResult } from "@/components/media/MediaSearch";

interface WiggRating {
  mediaId: string;
  unit: RatedUnit;
  value: SwipeValue;
  percent: number;
  tags: string[];
  spoilerLevel: SpoilerLevel;
}

export function useWiggPersistence() {
  const [isSaving, setIsSaving] = useState(false);
  const { user } = useAuth();

  const saveWiggRating = async (rating: WiggRating): Promise<boolean> => {
    if (!user) {
      toast({
        title: "Authentication required",
        description: "Please log in to save ratings",
        variant: "destructive",
      });
      return false;
    }

    try {
      setIsSaving(true);

      const result = await wiggPersistenceService.saveWiggRating({ ...rating, userId: user.id });

      if (!result.success) {
        throw new Error(result.error.message);
      }

      toast({
        title: "Rating saved",
        description: describeRating(rating.unit, rating.value),
      });

      return true;
    } catch (error) {
      console.error("Error saving rating:", error);
      toast({
        title: "Save failed",
        description: "Could not save your rating. Please try again.",
        variant: "destructive",
      });
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  const saveMoment = async (
    moment: Moment,
    media: MediaSearchResult,
    episodeId?: string
  ): Promise<boolean> => {
    if (!user) {
      toast({
        title: "Authentication required",
        description: "Please log in to save moments",
        variant: "destructive",
      });
      return false;
    }

    try {
      setIsSaving(true);

      const result = await wiggPersistenceService.saveMoment({
        mediaId: media.id,
        episodeId,
        userId: user.id,
        anchorType: moment.anchorType,
        anchorValue: moment.anchorValue,
        whyTags: moment.whyTags,
        notes: moment.notes,
        spoilerLevel: moment.spoilerLevel
      });

      if (!result.success) {
        throw new Error(result.error.message);
      }

      toast({
        title: "Moment saved",
        description: "Your moment has been added to the community feed",
      });

      return true;
    } catch (error) {
      console.error("Error saving moment:", error);
      toast({
        title: "Save failed",
        description: "Could not save your moment. Please try again.",
        variant: "destructive",
      });
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  const saveMediaToDatabase = async (media: MediaSearchResult): Promise<string> => {
    const result = await wiggPersistenceService.saveMediaToDatabase({
      type: media.type,
      title: media.title,
      year: media.year,
      duration: media.duration,
      chapterCount: media.chapterCount,
      externalIds: media.externalIds
    });

    if (!result.success) {
      throw new Error(result.error.message);
    }

    return result.data;
  };

  return {
    isSaving,
    saveWiggRating,
    saveMoment,
    saveMediaToDatabase,
  };
}