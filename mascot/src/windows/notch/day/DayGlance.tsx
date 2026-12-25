import type { NotchDay } from '@shared/notch.ts';
import { BrokFace } from '../parts/BrokFace.tsx';
import { Button } from '../parts/Button.tsx';
import { nth } from '../parts/order.ts';
import { useNotch } from '../state/useNotch.ts';
import { DAY_COLORS, DAY_NAMES } from './categories.ts';
import { openReport, openWeek, pauseDay, resumeDay } from './dayActions.ts';
import { DayChip } from './DayChip.tsx';
import { DayStrip } from './DayStrip.tsx';
import { clockAt, hasDay, lengthOf } from './dayTimes.ts';

const STRIP_WIDTH = 504;

function longestWords({ longest }: NotchDay) {
  if (!longest) return 'No long stretch yet.';
  return `Longest stretch ${lengthOf(longest.end - longest.start)}, from ${clockAt(longest.start)}.`;
}

export function DayGlance() {
  const { day } = useNotch().news;
  if (!hasDay(day)) return null;
  return (
    <>
      <div>
        <div className="in dk-title" style={nth(0)}>
          <span className="num">{lengthOf(day.focus)}</span> <span className="sf">focused</span>
        </div>
        <div className="in dk-sub" style={nth(1)}>
          <span className="num">{lengthOf(day.active)}</span> on your Mac since {clockAt(day.first ?? 0)}.{' '}
          {longestWords(day)}
        </div>
      </div>
      <div className="in" style={nth(2)}>
        <DayStrip day={day} height={14} width={STRIP_WIDTH} showsNow />
      </div>
      <div className="in dk-chips" style={nth(3)}>
        {day.top.map(([kind, minutes]) => (
          <DayChip key={kind} color={DAY_COLORS[kind]} name={DAY_NAMES[kind] ?? kind} minutes={minutes} />
        ))}
      </div>
      <div className="in dk-say" style={nth(4)}>
        <BrokFace size={18} />
        <span>
          <DayLine day={day} />
        </span>
      </div>
      <div className="in flex gap-8" style={nth(4)}>
        <Button onPress={() => openReport()}>Full report</Button>
        <Button className="clear" onPress={openWeek}>
          This week
        </Button>
        {day.paused ? (
          <Button className="clear" onPress={resumeDay}>
            Resume tracking
          </Button>
        ) : (
          <Button className="clear" onPress={pauseDay}>
            Pause for an hour
          </Button>
        )}
      </div>
    </>
  );
}

function DayLine({ day: { line, longest } }: { day: NotchDay }) {
  if (line) return line;
  if (!longest) return 'Brok is still learning your day. Ideas arrive this evening.';
  return (
    <>
      Your longest stretch so far was <b>{lengthOf(longest.end - longest.start)}</b>, from{' '}
      {clockAt(longest.start)}.
    </>
  );
}
