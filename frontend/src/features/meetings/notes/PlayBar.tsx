import type { Meeting } from '@shared/meetings.ts';
import { Button } from '@/components/Button.tsx';
import { useStore } from '@/lib/Store.ts';
import { recording } from '../recording.ts';
import { useJob } from '../useJob.ts';
import { clock } from '../words.ts';

const PLAY = 'M3 1.6 10.4 6 3 10.4z';
const PAUSE = 'M2 2h3v8H2zM7 2h3v8H7z';

export function PlayBar({ meeting }: { meeting: Meeting }) {
  const { at, isPlaying } = useStore(recording);
  const { run } = useJob();
  const length = Math.max(meeting.secs, 1);
  const place = at ?? 0;
  return (
    <div className="sticky -top-24 z-1 -mx-28 -mt-24 mb-8 flex min-h-64 items-center gap-12 bg-page px-28 pt-16 pb-12 text-note leading-20 whitespace-nowrap max-paired:top-0">
      {meeting.audio && (
        <Button
          size="icon"
          aria-label={isPlaying ? 'Pause' : 'Play the recording'}
          onClick={() => run(() => recording.toggle(meeting.id))}
        >
          <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
            <path d={isPlaying ? PAUSE : PLAY} fill="currentColor" />
          </svg>
        </Button>
      )}
      <input
        type="range"
        min="0"
        max={length}
        step="1"
        value={Math.round(place)}
        onChange={event => recording.moveTo(Number(event.target.value))}
        aria-label="Place in the meeting"
        className="time-slider min-w-60 flex-1"
        style={{ '--played': `${((place / length) * 100).toFixed(1)}%` }}
      />
      <span className="text-dim tabular-nums">{`${clock(place)} / ${clock(length)}`}</span>
    </div>
  );
}
