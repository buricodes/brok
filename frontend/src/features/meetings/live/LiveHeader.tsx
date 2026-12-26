import { MovingBars } from '@/components/MovingBars.tsx';
import type { LiveMeeting } from '@shared/meetings.ts';
import { callBrok } from '@/lib/api.ts';
import { doneSchema } from '@/lib/saving.ts';
import { hearsNothing, type LiveNow } from '../liveKeeper.ts';
import { useEditedName } from '../useEditedName.ts';
import { useJob } from '../useJob.ts';
import { clock } from '../words.ts';
import { SoundSource } from './SoundSource.tsx';
import { useLiveSeconds } from './useLiveSeconds.ts';

const MOST_NAMES = 5;
const LABEL = 'Name this meeting';

interface LiveHeaderProps {
  now: LiveNow;
  live: LiveMeeting;
}

export function LiveHeader({ now, live }: LiveHeaderProps) {
  const seconds = useLiveSeconds(now);
  const { run } = useJob();
  const { field } = useEditedName(live.title, title =>
    run(() => callBrok('meet-set', { title }, doneSchema)),
  );
  const speakers = [...new Set(now.lines.map(line => line.who))].slice(0, MOST_NAMES);
  return (
    <div className="flex min-h-68 flex-wrap items-center gap-12 border-b border-rule px-28 py-14">
      <div className="min-w-160 flex-1">
        <input
          {...field}
          placeholder={LABEL}
          aria-label={LABEL}
          className="block w-full border-0 bg-transparent p-0 text-figure font-semibold tracking-figure text-ellipsis text-text outline-none! placeholder:text-disabled focus-visible:shadow-name-focus"
        />
        <span className="text-dim">{speakers.join(', ') || 'Waiting for the first words'}</span>
      </div>
      {live.host !== 'visit' && <SoundSource source="mic" live={live} />}
      {live.host === 'notch' && <SoundSource source="call" live={live} />}
      <div className="flex min-w-96 items-center justify-end gap-12 text-found font-semibold">
        {!live.paused && !hearsNothing(live) && <MovingBars />}
        <span className="tabular-nums">{clock(seconds)}</span>
      </div>
    </div>
  );
}
