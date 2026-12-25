import { cn } from '@/lib/cn.ts';
import { Button, MainButton } from '../parts/Button.tsx';
import { nth } from '../parts/order.ts';
import { openApp } from '../state/actions.ts';
import { useNotch } from '../state/useNotch.ts';
import { LastWords } from './LastWords.tsx';
import { markMoment, stopNotes, toggleRecap } from './meetingActions.ts';
import { hearsNothing } from './meetingTime.ts';
import { MeetingClock, Wave } from './signs.tsx';

const DEAF = 'Brok cannot hear anything. Allow the microphone in Settings, This Mac.';

export function MeetingLive() {
  const { now, recap, isRecapping, isMarked } = useNotch().meeting;
  if (now?.mode !== 'live') return null;
  const { title, paused, trouble, lines } = now;
  const isOpen = !!recap || isRecapping;
  return (
    <>
      <div className="ears px-16">
        <MeetingClock isPaused={paused} />
        {!paused && <Wave />}
      </div>
      <div className="body flex flex-col px-18 pt-8 pb-18">
        <div className="in mts truncate" style={nth(0)}>
          {title || 'Meeting notes'}
        </div>
        <LastWords line={lines.at(-1)} trouble={trouble || (hearsNothing(now) ? DEAF : '')} />
        <div className={cn('mfold', isOpen && 'open')}>
          <div>
            <p>{isRecapping ? 'Reading back…' : recap}</p>
          </div>
        </div>
        <div className="in mt-14 flex gap-6" style={nth(2)}>
          <MainButton className="mwide" onPress={markMoment}>
            {isMarked ? 'Marked' : 'Mark this moment'}
          </MainButton>
          <Button onPress={toggleRecap}>{recap ? 'Close' : 'Catch me up'}</Button>
          <Button onPress={() => openApp({ page: 'meeting' })}>Open</Button>
          <span className="flex-1" />
          <Button onPress={stopNotes}>Stop</Button>
        </div>
      </div>
    </>
  );
}
