import { CLICK_BUCKETS } from '@shared/wigg/clickSummary';

type SliderBucket = { id: string; short: string };
import { cn } from '@/lib/utils';

/**
 * The slider over the seven "when it clicked" ranges (a game's hours by default). `stop` is the picked range's index,
 * or undefined when nothing is picked yet; the thumb then rests at `restingStop`.
 * Dragging, arrow keys, or a tap where the thumb rests all pick a range.
 */
export function ClickSlider({
  stop,
  restingStop,
  valueText,
  onPick,
  className,
  buckets = CLICK_BUCKETS,
}: {
  stop: number | undefined;
  restingStop: number;
  valueText: string;
  onPick: (index: number) => void;
  className?: string;
  /** The ranges on the title's own scale. */
  buckets?: readonly SliderBucket[];
}) {
  const last = buckets.length - 1;
  const fill = stop === undefined ? 0 : (stop / last) * 100;
  return (
    <div className={className}>
      <div className="relative h-12">
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-[17px] h-3.5 overflow-hidden rounded-full border-2 border-wz-ink"
        >
          <div className="h-full bg-wz-pink" style={{ width: `${fill}%` }} />
        </div>
        <input
          type="range"
          min={0}
          max={last}
          step={1}
          value={stop ?? restingStop}
          aria-label="When it clicked"
          aria-valuetext={valueText}
          data-picked={stop !== undefined}
          onChange={event => onPick(Number(event.target.value))}
          onClick={event => onPick(Number(event.currentTarget.value))}
          className="wz-range relative"
        />
      </div>
      <div aria-hidden="true" data-slider-ticks className={cn('mt-1 flex justify-between font-mono text-2xs text-muted-foreground')}>
        {buckets.map(bucket => (
          <span key={bucket.id}>{bucket.short}</span>
        ))}
      </div>
    </div>
  );
}
