import { useQuery } from '@tanstack/react-query';

export interface ProgressSegment {
  startPct: number;
  endPct: number;
  meanScore?: number;
  userScore?: number;
}

export interface TitleProgressData {
  totalLengthSeconds?: number;
  totalLengthPercent?: number;
  segments: ProgressSegment[];
}

/**
 * Community pacing for one title.
 *
 * There is no community pacing source yet, so this answers with no segments
 * and the UI shows its "no WIGGs yet" state. It used to return a made-up
 * 20-segment curve, which put "Gets good 0%" and "Based on 20 segments" on
 * every title. When real numbers exist (title_metrics, or the planned AI
 * baseline estimates), fetch them in `fetchTitleProgress` and nothing else
 * has to change.
 */
export async function fetchTitleProgress(_titleId: string): Promise<TitleProgressData> {
  return { segments: [] };
}

export function useTitleProgress(titleId: string, options: { enabled?: boolean } = {}): {
  data: TitleProgressData | null;
  isLoading: boolean;
  error: Error | null;
} {
  const { enabled = true } = options;

  const result = useQuery({
    queryKey: ['titleProgress', titleId],
    queryFn: () => fetchTitleProgress(titleId),
    enabled: enabled && !!titleId,
  });

  return {
    data: result.data ?? null,
    isLoading: result.isLoading,
    error: (result.error as Error | null) ?? null,
  };
}
