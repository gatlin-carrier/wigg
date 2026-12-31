import { useRef, useState, type KeyboardEvent } from 'react';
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
import { CLICK_BUCKETS, type ClickAspect, type ClickBucketId, type ClickOutcome } from '@/lib/wigg/clickSummary';
import { cn } from '@/lib/utils';

/** What the player picked, kept through sign-in. */
export interface ClickDraft {
  aspect: ClickAspect;
  /** A range id, or 'never' / 'still_playing'. */
  answer?: ClickBucketId | 'never' | 'still_playing';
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

const OTHER_ANSWERS: Array<{ value: 'never' | 'still_playing'; label: string }> = [
  { value: 'never', label: 'It never clicked' },
  { value: 'still_playing', label: "I'm still playing" },
];

/** Where the thumb rests before anyone moves it: the middle of the seven ranges. */
const RESTING_STOP = 3;

function stopOf(answer: ClickDraft['answer']): number | undefined {
  const index = CLICK_BUCKETS.findIndex(bucket => bucket.id === answer);
  return index === -1 ? undefined : index;
}

function outcomeOf(answer: NonNullable<ClickDraft['answer']>): ClickOutcome {
  return answer === 'never' || answer === 'still_playing' ? answer : 'clicked';
}

/** A radio group of buttons: arrow keys move between them, as with native radios. */
function RadioPills<T extends string>({
  label,
  options,
  value,
  onChange,
  className,
  pillClassName,
}: {
  label: string;
  options: Array<{ value: T; label: string }>;
  value: T | undefined;
  onChange: (value: T) => void;
  className?: string;
  pillClassName?: string;
}) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const selectedIndex = options.findIndex(option => option.value === value);
  const focusIndex = selectedIndex === -1 ? 0 : selectedIndex;

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const step =
      event.key === 'ArrowRight' || event.key === 'ArrowDown'
        ? 1
        : event.key === 'ArrowLeft' || event.key === 'ArrowUp'
          ? -1
          : 0;
    if (!step) return;
    event.preventDefault();
    const next = (index + step + options.length) % options.length;
    onChange(options[next].value);
    refs.current[next]?.focus();
  };

  return (
    <div role="radiogroup" aria-label={label} className={className}>
      {options.map((option, index) => {
        const checked = option.value === value;
        return (
          <button
            key={option.value}
            ref={element => {
              refs.current[index] = element;
            }}
            type="button"
            role="radio"
            aria-checked={checked}
            tabIndex={index === focusIndex ? 0 : -1}
            onClick={() => onChange(option.value)}
            onKeyDown={event => handleKeyDown(event, index)}
            className={cn(
              'min-h-11 rounded-full px-3 text-[15px] font-bold transition-colors duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
              checked ? 'bg-[var(--wz-ink)] text-[var(--wz-navy)]' : 'bg-transparent text-foreground hover:bg-muted',
              pillClassName,
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

export default function RatingFlowV2({ media, draft }: { media: MediaSearchResult; draft?: ClickDraft }) {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const { user } = useAuth();

  usePageHeader({ title: undefined, subtitle: undefined, showBackButton: true, showHomeButton: true });

  const [aspect, setAspect] = useState<ClickAspect>(draft?.aspect ?? 'both');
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
  const pickStop = (index: number) => pickAnswer(CLICK_BUCKETS[index]?.id);

  const stop = stopOf(answer);
  const sliderStop = stop ?? lastStopRef.current;
  if (stop !== undefined) lastStopRef.current = stop;
  const fill = stop === undefined ? 0 : (stop / (CLICK_BUCKETS.length - 1)) * 100;
  const readout =
    stop !== undefined
      ? { text: CLICK_BUCKETS[stop].label, valueText: CLICK_BUCKETS[stop].label, picked: true }
      : answer
        ? { text: answer === 'never' ? 'Never did' : 'Still playing', valueText: OTHER_ANSWERS.find(o => o.value === answer)!.label, picked: true }
        : { text: 'Slide to pick', valueText: 'Not picked yet', picked: false };

  const gameId = media.id.startsWith('game:') ? media.id.slice('game:'.length) : undefined;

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
        range: outcome === 'clicked' ? (answer as ClickBucketId) : null,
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
          className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-[var(--wz-ink)] bg-[var(--wz-yellow)] text-[var(--wz-navy)] shadow-[3px_3px_0_var(--wz-pink)] animate-in zoom-in-50 duration-300"
        >
          <Check className="h-7 w-7" strokeWidth={3} />
        </span>
        <h1 className="mt-5 font-display text-3xl text-foreground">Saved. Thanks!</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Your answer helps the next player know when {media.title} gets good.
        </p>
        {gameId && (
          <Button
            type="button"
            size="lg"
            onClick={() => navigate(`/media/game/${gameId}`)}
            className="wz-cta mt-6 min-h-14 w-full text-lg"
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

      <section className="mt-6">
        <h2 className="font-mono text-xs uppercase tracking-wider text-muted-foreground">What are you rating?</h2>
        <RadioPills
          label="What are you rating?"
          options={ASPECTS}
          value={aspect}
          onChange={setAspect}
          className="mt-2 grid grid-cols-3 gap-1 rounded-full border-2 border-[var(--wz-ink)] p-1"
        />
      </section>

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
        <div className="relative mt-5 h-12">
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-[17px] h-3.5 rounded-full border-2 border-[var(--wz-ink)]"
            style={{
              background: `linear-gradient(90deg, var(--wz-pink) 0%, var(--wz-pink) ${fill}%, transparent ${fill}%)`,
            }}
          />
          <input
            type="range"
            min={0}
            max={CLICK_BUCKETS.length - 1}
            step={1}
            value={sliderStop}
            aria-label="When it clicked"
            aria-valuetext={readout.valueText}
            data-picked={stop !== undefined}
            onChange={event => pickStop(Number(event.target.value))}
            onClick={event => pickStop(Number(event.currentTarget.value))}
            className="wz-range relative"
          />
        </div>
        <div aria-hidden="true" className="mt-1 flex justify-between font-mono text-[10px] text-muted-foreground">
          {CLICK_BUCKETS.map(bucket => (
            <span key={bucket.id}>{bucket.short}</span>
          ))}
        </div>

        <div className="mt-6 grid grid-cols-2 gap-2">
          {OTHER_ANSWERS.map(option => {
            const pressed = answer === option.value;
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={pressed}
                onClick={() => pickAnswer(pressed ? undefined : option.value)}
                className={cn(
                  'min-h-11 rounded-full border-2 px-3 font-mono text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
                  pressed
                    ? 'border-[var(--wz-ink)] bg-[var(--wz-yellow)] text-[var(--wz-navy)]'
                    : 'border-[var(--wz-ink)] bg-transparent text-foreground hover:bg-muted',
                )}
              >
                {option.label}
              </button>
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
              className="mt-2 w-full resize-none rounded-xl border-2 border-[var(--wz-ink)] bg-card px-3 py-2 text-base text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
          <label className="flex min-h-11 items-center gap-3 text-sm text-foreground">
            <input
              type="checkbox"
              checked={spoiler}
              onChange={event => setSpoiler(event.target.checked)}
              className="h-5 w-5 accent-[var(--wz-pink)]"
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
          size="lg"
          disabled={!answer || status === 'saving'}
          onClick={() => void handleSave()}
          className="wz-cta min-h-14 w-full text-lg focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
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
