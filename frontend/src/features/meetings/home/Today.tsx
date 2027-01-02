import type { MeetingsHome, Seat, TodayMeeting } from '@shared/meetings.ts';
import { seatTakenSchema } from '@shared/meetings.ts';
import { SegmentedControl } from '@/components/SegmentedControl.tsx';
import { WordButton } from '@/components/WordButton.tsx';
import { callBrok } from '@/lib/api.ts';
import { doneSchema } from '@/lib/saving.ts';
import { useTodayChange } from '../meetingData.ts';
import { useJob } from '../useJob.ts';
import { SeatFaces } from './SeatFaces.tsx';
import { isInside, seatInWords } from './seatWords.ts';
import { WhatToSay } from './WhatToSay.tsx';
import { clockOf } from '@/lib/times.ts';

const SEATS: { value: Seat; label: string }[] = [
  { value: 'me', label: 'Only me' },
  { value: 'listen', label: 'Brok listens' },
  { value: 'away', label: 'Brok for me' },
];

interface TodayProps {
  home: MeetingsHome;
  now: number;
}

export function Today({ home: { today }, now }: TodayProps) {
  const left = today.filter(meeting => meeting.end > now || isInside(meeting));
  if (!left.length) return null;
  return (
    <section aria-labelledby="meetings-today" className="mt-34">
      <h3 id="meetings-today" className="m-0 text-figure font-semibold tracking-figure">
        Meetings today
      </h3>
      <p className="m-0 mt-2 text-dim">Say who takes a seat. Everyone sees that Brok is there.</p>
      <ul className="m-0 mt-8 p-0">
        {left.map(meeting => (
          <TodayRow key={meeting.key} meeting={meeting} now={now} />
        ))}
      </ul>
    </section>
  );
}

function TodayRow({ meeting, now }: { meeting: TodayMeeting; now: number }) {
  const { key, title, start, hasLink, seat, state, why } = meeting;
  const replace = useTodayChange();
  const { run } = useJob();
  const take = (part: { seat: Seat; say?: string }) =>
    run(async () => replace((await callBrok('meet-seat', { key, ...part }, seatTakenSchema)).today));
  const canGoAgain = seat !== 'me' && start <= now && !isInside(meeting) && (state === 'left' || !!why);
  return (
    <li className="list-none border-b border-rule py-12 last:border-b-0">
      <div className="flex flex-wrap items-center gap-x-18 gap-y-10">
        <time className="w-44 flex-none self-start pt-2 tabular-nums">{clockOf(start)}</time>
        <div className="min-w-220 flex-1">
          <b className="block text-found font-semibold">{title}</b>
          <div className="mt-6 flex items-center gap-10">
            <SeatFaces meeting={meeting} />
            <span role="status" className="min-w-0 text-detail text-dim">
              {seatInWords(meeting)}
            </span>
          </div>
        </div>
        {canGoAgain && (
          <WordButton
            className="text-detail text-muted"
            onClick={() => run(() => callBrok('meet-go-again', { key }, doneSchema))}
          >
            {state === 'left' && !why ? 'Let Brok back in' : 'Try again'}
          </WordButton>
        )}
        {hasLink && (
          <SegmentedControl
            label={`Who goes to ${title}`}
            options={SEATS}
            value={seat}
            onChange={next => void take({ seat: next })}
          />
        )}
      </div>
      {hasLink && seat === 'away' && !isInside(meeting) && state !== 'left' && (
        <WhatToSay meeting={meeting} onSave={say => take({ seat, say })} />
      )}
    </li>
  );
}
