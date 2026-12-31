import { useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { MediaSearchResult } from '@/components/media/MediaSearch';
import { usePageHeader } from '@/contexts/HeaderContext';
import { useAuth } from '@/hooks/useAuth';
import { saveClickReport } from '@/lib/api/services/clickReports';
import { wiggPersistenceService } from '@/lib/api/services/wiggPersistence';
import { buildSignInPath } from '@/lib/authReturn';
import {
  clickScale,
  clickScaleFor,
  type AnyClickBucketId,
  type ClickAspect,
  type ClickOutcome,
  type ClickScaleId,
} from '@shared/wigg/clickSummary';
import { cn } from '@/lib/utils';
import { ClickSlider } from '@/components/wigg2/ClickSlider';
import { SegmentedControl } from '@/components/wigg2/SegmentedControl';
import { ToggleChip } from '@/components/wigg2/ToggleChip';

/** What the player picked, kept through sign-in. */
export interface ClickDraft {
  aspect: ClickAspect;
  /** A range id, or 'never' / 'still_playing'. */
  answer?: AnyClickBucketId | 'never' | 'still_playing';
  note?: string;
  spoiler?: boolean;
}

export interface RatingFlowState {
  media?: MediaSearchResult;
  clickDraft?: ClickDraft;
  /** Set by "Advanced options" to open the full rating page instead. */
  advanced?: boolean;
}

const ASPECTS: Array<{ value: ClickAspect; label: string }> = [
  { value: 'gameplay', label: 'Gameplay' },
  { value: 'story', label: 'Story' },
  { value: 'both', label: 'Both' },
];

/** The words that change with the medium. Only games ask about gameplay or story. */
const SCALE_WORDS: Record<ClickScaleId, { still: string; stillShort: string; audience: string }> = {
  game: { still: "I'm still playing", stillShort: 'Still playing', audience: 'player' },
  movie: { still: "I'm still watching", stillShort: 'Still watching', audience: 'viewer' },
  tv: { still: "I'm still watching", stillShort: 'Still watching', audience: 'viewer' },
  book: { still: "I'm still reading", stillShort: 'Still reading', audience: 'reader' },
  podcast: { still: "I'm still listening", stillShort: 'Still listening', audience: 'listener' },
  manga: { still: "I'm still reading", stillShort: 'Still reading', audience: 'reader' },
};

/** The title's 2.0 page, from the catalog id the page sent ("game:239060" → /media/game/239060). */
function titlePagePath(mediaId: string): string | undefined {
  const at = mediaId.indexOf(':');
  if (at <= 0) return undefined;
  const source = mediaId.slice(0, at);
  const id = mediaId.slice(at + 1);
  const known = ['game', 'tmdb', 'tmdb-movie', 'tmdb-tv', 'openlibrary', 'podcast', 'mangadex'];
  return id && known.includes(source) ? `/media/${source}/${encodeURIComponent(id)}` : undefined;
}

/** Where the thumb rests before anyone moves it: the middle of the seven ranges. */
const RESTING_STOP = 3;


function outcomeOf(answer: NonNullable<ClickDraft['answer']>): ClickOutcome {
  return answer === 'never' || answer === 'still_playing' ? answer : 'clicked';
}

export default function RatingFlowV2({ media, draft }: { media: MediaSearchResult; draft?: ClickDraft }) {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const scaleId = clickScaleFor(media.type) ?? 'game';
  const buckets = clickScale(scaleId).buckets;
  const words = SCALE_WORDS[scaleId];
  const isGame = scaleId === 'game';
  const otherAnswers: Array<{ value: 'never' | 'still_playing'; label: string }> = [
    { value: 'never', label: 'It never clicked' },
    { value: 'still_playing', label: words.still },
  ];
  const stopOf = (value: ClickDraft['answer']): number | undefined => {
    const index = buckets.findIndex(bucket => bucket.id === value);
    return index === -1 ? undefined : index;
  };

  usePageHeader({ title: undefined, subtitle: undefined, showBackButton: true, showHomeButton: true });

  const [aspectChoice, setAspect] = useState<ClickAspect>(draft?.aspect ?? 'both');
  // Movies, shows and books are rated as a whole.
  const aspect: ClickAspect = isGame ? aspectChoice : 'both';
  const [answer, setAnswer] = useState<ClickDraft['answer']>(draft?.answer);
  const [note, setNote] = useState(draft?.note ?? '');
  const [spoiler, setSpoiler] = useState(Boolean(draft?.spoiler));
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  /** Keeps the thumb where it was when the player switches to "never" or "still playing". */
  const lastStopRef = useRef(stopOf(draft?.answer) ?? RESTING_STOP);

  const pickAnswer = (next: ClickDraft['answer']) => {
    setAnswer(next);
    if (status === 'error') setStatus('idle');
  };
  const pickStop = (index: number) => pickAnswer(buckets[index]?.id);

  const stop = stopOf(answer);
  if (stop !== undefined) lastStopRef.current = stop;
  const readout =
    stop !== undefined
      ? { text: buckets[stop].label, valueText: buckets[stop].label, picked: true }
      : answer
        ? {
            text: answer === 'never' ? 'Never did' : words.stillShort,
            valueText: otherAnswers.find(o => o.value === answer)!.label,
            picked: true,
          }
        : { text: 'Slide to pick', valueText: 'Not picked yet', picked: false };

  const backPath = titlePagePath(media.id);

  const handleSave = async () => {
    if (!answer) return;

    if (!user) {
      const clickDraft: ClickDraft = { aspect, answer, note, spoiler };
      navigate(buildSignInPath('/add-wigg', 'Sign in to save your answer.'), {
        state: { returnState: { media, clickDraft } satisfies RatingFlowState },
      });
      return;
    }

    setStatus('saving');
    try {
      const mediaResult = await wiggPersistenceService.saveMediaToDatabase({
        type: media.type,
        title: media.title,
        year: media.year,
        duration: media.duration,
        externalIds: media.externalIds,
      });
      if (!mediaResult.success) throw new Error(mediaResult.error.message);

      const outcome = outcomeOf(answer);
      await saveClickReport({
        userId: user.id,
        mediaId: mediaResult.data,
        aspect,
        outcome,
        range: outcome === 'clicked' ? (answer as AnyClickBucketId) : null,
        note,
        spoiler: spoiler ? '1' : '0',
      });
      void queryClient.invalidateQueries({ queryKey: ['community-contributions'] });
      setStatus('saved');
    } catch {
      setStatus('error');
    }
  };

  if (status === 'saved') {
    return (
      <div className="container mx-auto flex max-w-lg flex-col items-center px-4 py-12 text-center font-sans">
        <span
          aria-hidden="true"
          className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-wz-ink bg-wz-yellow text-wz-navy shadow-pop-sm animate-in zoom-in-50 duration-300"
        >
          <Check className="h-7 w-7" strokeWidth={3} />
        </span>
        <h1 className="mt-5 font-display text-3xl text-foreground">Saved. Thanks!</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Your answer helps the next {words.audience} know when {media.title} gets good.
        </p>
        {backPath && (
          <Button
            type="button"
            variant="cta"
            size="xl"
            onClick={() => navigate(backPath)}
            className="mt-6 w-full"
          >
            Back to {media.title}
          </Button>
        )}
      </div>
    );
  }

  const outcome = answer ? outcomeOf(answer) : undefined;
  const noteLabel =
    outcome === 'never'
      ? 'Why not? (optional)'
      : outcome === 'still_playing'
        ? 'How is it going? (optional)'
        : 'Why did it click? (optional)';

  return (
    <div className="container mx-auto max-w-lg px-4 py-5 font-sans">
      <p className="font-mono text-xs uppercase tracking-wider text-muted-foreground">Your answer</p>
      <h1 className="mt-1 font-display text-3xl leading-tight text-foreground">
        When did {media.title} click for you?
      </h1>

      {isGame && (
        <section className="mt-6">
          <h2 className="font-mono text-xs uppercase tracking-wider text-muted-foreground">What are you rating?</h2>
          <SegmentedControl
            label="What are you rating?"
            options={ASPECTS}
            value={aspectChoice}
            onChange={setAspect}
            className="mt-2"
          />
        </section>
      )}

      <section className="mt-8" aria-labelledby="click-heading">
        <h2 id="click-heading" className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
          It clicked
        </h2>
        <p
          aria-live="polite"
          className={cn(
            'mt-1 font-display text-5xl leading-none',
            readout.picked ? 'text-foreground' : 'text-muted-foreground',
          )}
        >
          {readout.text}
        </p>
        <ClickSlider
          stop={stop}
          restingStop={lastStopRef.current}
          valueText={readout.valueText}
          onPick={pickStop}
          buckets={buckets}
          className="mt-5"
        />

        <div className="mt-6 grid grid-cols-2 gap-2">
          {otherAnswers.map(option => {
            const pressed = answer === option.value;
            return (
              <ToggleChip
                key={option.value}
                pressed={pressed}
                onClick={() => pickAnswer(pressed ? undefined : option.value)}
              >
                {option.label}
              </ToggleChip>
            );
          })}
        </div>
      </section>

      {answer && (
        <section className="mt-6 space-y-3 animate-in fade-in slide-in-from-bottom-2 duration-200">
          <div>
            <label htmlFor="click-note" className="text-sm font-medium text-foreground">
              {noteLabel}
            </label>
            <textarea
              id="click-note"
              value={note}
              maxLength={280}
              rows={2}
              onChange={event => setNote(event.target.value)}
              className="mt-2 w-full resize-none rounded-xl border-2 border-wz-ink bg-card px-3 py-2 text-base text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
          <label className="flex min-h-11 items-center gap-3 text-sm text-foreground">
            <input
              type="checkbox"
              checked={spoiler}
              onChange={event => setSpoiler(event.target.checked)}
              className="h-5 w-5 accent-wz-pink"
            />
            Contains spoilers
          </label>
        </section>
      )}

      {/* Stays at the bottom of the screen, so Save is in reach on short phones once the note opens */}
      <section
        aria-label="Save your answer"
        className="sticky bottom-0 z-10 -mx-4 mt-6 bg-gradient-to-t from-background via-background/95 to-background/0 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4"
      >
        {status === 'error' && (
          <p role="alert" className="mb-3 rounded-xl border border-destructive/40 bg-card p-3 text-sm text-foreground">
            We couldn&apos;t save your answer. Check your connection and try again.
          </p>
        )}
        <Button
          type="button"
          variant="cta"
          size="xl"
          disabled={!answer || status === 'saving'}
          onClick={() => void handleSave()}
          className="w-full"
        >
          {status === 'saving' ? 'Saving…' : 'Save'}
        </Button>
      </section>

      <div className="mt-1 text-center">
        <button
          type="button"
          onClick={() =>
            navigate(`/add-wigg${location.search}`, {
              replace: true,
              state: { media, advanced: true } satisfies RatingFlowState,
            })
          }
          className="inline-flex min-h-11 items-center px-2 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Advanced options
        </button>
      </div>
    </div>
  );
}
