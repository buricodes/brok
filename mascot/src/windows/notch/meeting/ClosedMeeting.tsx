import { Dot } from '../parts/signs.tsx';
import { useNotch } from '../state/useNotch.ts';
import { MeetingClock, Wave } from './signs.tsx';

export function ClosedMeeting() {
  const { meeting, pending } = useNotch();
  if (meeting.now?.mode !== 'live')
    return (
      <div className="ears wide">
        <span className="ear font-medium text-rose">
          Brok is <span className="sf text-14">writing</span>
        </span>
        <Wave />
      </div>
    );
  return (
    <div className="ears wide">
      <MeetingClock isPaused={meeting.now.paused} />
      <MeetingSign isPaused={meeting.now.paused} needsYou={pending.length > 0} />
    </div>
  );
}

function MeetingSign({ isPaused, needsYou }: { isPaused: boolean; needsYou: boolean }) {
  if (needsYou)
    return (
      <span className="ear gap-6 text-11 text-amber">
        <Dot color="#FFB224" />
        <span className="wd">Needs you</span>
      </span>
    );
  return isPaused ? <span className="ear text-11 text-pale">Paused</span> : <Wave />;
}
