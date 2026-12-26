import { useRef } from 'react';
import { meetingSchema, type LiveMeeting } from '@shared/meetings.ts';
import { callBrok } from '@/lib/api.ts';
import { cn } from '@/lib/cn.ts';
import { COLUMNS } from '../columns.tsx';
import type { LiveNow } from '../liveKeeper.ts';
import { linePlaces } from '../notes/glide.ts';
import { useJob } from '../useJob.ts';
import type { MeetingPlace } from '../useMeetingPlace.ts';
import { LiveButtons } from './LiveButtons.tsx';
import { LiveHeader } from './LiveHeader.tsx';
import { OwnNotes } from './OwnNotes.tsx';
import { SaidSoFar } from './SaidSoFar.tsx';
import { VisitBar } from './VisitBar.tsx';
import { useCatchUp } from './useCatchUp.ts';
import { useOwnNotes } from './useOwnNotes.ts';
import { useStayAtEnd } from './useStayAtEnd.ts';

interface LiveViewProps {
  now: LiveNow;
  live: LiveMeeting;
  meetings: MeetingPlace;
}

export function LiveView({ now, live, meetings }: LiveViewProps) {
  const { place, isStopping, showStopped } = meetings;
  const pad = useRef<HTMLTextAreaElement>(null);
  const ownNotes = useOwnNotes(live);
  const catchUp = useCatchUp(live.id);
  const { box, onScroll, goToTop } = useStayAtEnd(catchUp.isOpen);
  const stopping = useJob();

  const stop = () =>
    stopping.run(async () => {
      isStopping.current = true;
      try {
        await ownNotes.finish();
        const meeting = await callBrok('meet-stop', {}, meetingSchema);
        showStopped(meeting, linePlaces(pad.current));
      } finally {
        isStopping.current = false;
      }
    });
  function pressCatchUp() {
    if (catchUp.isOpen) return catchUp.close();
    void catchUp.read();
    goToTop();
  }
  return (
    <div className="grid h-full grid-rows-[auto_minmax(0,1fr)_auto]">
      <div>
        <LiveHeader now={now} live={live} />
        {live.visit && <VisitBar visit={live.visit} />}
      </div>
      <div className={cn(COLUMNS, 'paired:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]')}>
        <OwnNotes
          live={live}
          pad={pad}
          text={ownNotes.text}
          onType={ownNotes.type}
          justStarted={place.page === 'live' && place.justStarted}
        />
        <SaidSoFar live={live} lines={now.lines} catchUp={catchUp} box={box} onScroll={onScroll} />
      </div>
      <LiveButtons
        live={live}
        isReadingBack={catchUp.isReading}
        isStopping={stopping.isBusy}
        onCatchUp={pressCatchUp}
        onStop={stop}
      />
    </div>
  );
}
