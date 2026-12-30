import { useState, useCallback } from "react";
import { type Unit } from "@/components/wigg/SwipeRating";
import { type Moment } from "@/components/wigg/MomentCapture";
import { type MediaSearchResult } from "@/components/media/MediaSearch";

interface UseWiggSessionState {
  selectedMedia: MediaSearchResult | null;
  units: Unit[];
  currentUnitIndex: number;
  moments: Moment[];
  progress: number;
}

interface UseWiggSessionActions {
  setSelectedMedia: (media: MediaSearchResult | null) => void;
  setUnits: (units: Unit[]) => void;
  addMoment: (moment: Moment) => void;
  nextUnit: () => void;
  resetSession: () => void;
  setProgress: (progress: number) => void;
}

export function useWiggSession(): UseWiggSessionState & UseWiggSessionActions {
  const [selectedMedia, setSelectedMedia] = useState<MediaSearchResult | null>(null);
  const [units, setUnits] = useState<Unit[]>([]);
  const [currentUnitIndex, setCurrentUnitIndex] = useState(0);
  const [moments, setMoments] = useState<Moment[]>([]);
  const [progress, setProgress] = useState(1);

  const addMoment = useCallback((moment: Moment) => {
    setMoments((prev) => [moment, ...prev].slice(0, 12));
  }, []);

  const nextUnit = useCallback(() => {
    setCurrentUnitIndex((prev) => Math.min(units.length, prev + 1));
  }, [units.length]);

  const resetSession = useCallback(() => {
    setCurrentUnitIndex(0);
    setMoments([]);
    setProgress(1);
  }, []);

  return {
    selectedMedia,
    units,
    currentUnitIndex,
    moments,
    progress,
    setSelectedMedia,
    setUnits,
    addMoment,
    nextUnit,
    resetSession,
    setProgress,
  };
}