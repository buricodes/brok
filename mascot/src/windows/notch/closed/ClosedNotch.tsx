import { useNotch } from '../state/useNotch.ts';
import { BrokFace } from '../parts/BrokFace.tsx';
import { NotchFace } from '../parts/NotchFace.tsx';
import { Dot } from '../parts/signs.tsx';
import { ClosedMeeting } from '../meeting/ClosedMeeting.tsx';
import { MacLine } from '../macWork/MacLine.tsx';
import { BusyEar } from './BusyEar.tsx';
import { PeekEar } from './PeekEar.tsx';
import { QuietEar } from './QuietEar.tsx';
import { busyFaces, closedKind, countBusy } from './closedLook.ts';

export function ClosedNotch() {
  const state = useNotch();
  switch (closedKind(state)) {
    case 'picking':
      return (
        <div className="ears wide">
          <BrokFace size={21} className="ear hop" />
          <span className="ear gap-6 text-11 text-pale">
            <Dot color="#FF4FA3" />
            Point, then tap Control
          </span>
        </div>
      );
    case 'mac':
      return <MacLine />;
    case 'meeting':
      return <ClosedMeeting />;
    case 'busy':
      return <BusyNotch />;
    default:
      return (
        <div className="ears wide">
          <BrokFace size={21} className="ear hop" />
          <QuietEar />
        </div>
      );
  }
}

function BusyNotch() {
  const state = useNotch();
  const isWorking = countBusy(state.news) > 0;
  return (
    <div className="ears wide">
      <div className="ear stack">
        {busyFaces(state).map(bot => (
          <PeekEar key={bot.id} about={`bot:${bot.id}`} className="spot">
            <NotchFace
              bot={bot}
              size={21}
              mood={isWorking ? 'working' : 'needs'}
              className={isWorking ? 'bob' : 'sway'}
            />
          </PeekEar>
        ))}
      </div>
      <BusyEar />
    </div>
  );
}
