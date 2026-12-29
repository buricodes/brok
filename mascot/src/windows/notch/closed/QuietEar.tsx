import { CardEar } from '../card/CardEar.tsx';
import { DayEar } from '../day/DayEar.tsx';
import { clockOf, minutesUntil } from '../parts/times.ts';
import { NotchFace } from '../parts/NotchFace.tsx';
import { Dot } from '../parts/signs.tsx';
import { botOf } from '../state/bots.ts';
import { useNotch } from '../state/useNotch.ts';
import { quietKind, soonMeeting, soonWords } from './closedLook.ts';
import { PeekEar } from './PeekEar.tsx';

const ALMOST_MINUTES = 2;

export function QuietEar() {
  const state = useNotch();
  switch (quietKind(state)) {
    case 'soon':
      return <SoonEar />;
    case 'translating':
      return (
        <span className="ear gap-6 text-11 text-pale">
          <Dot color="#2FD27A" />
          <span className="wd">Translating</span>
        </span>
      );
    case 'card':
      return <CardEar />;
    case 'new':
      return (
        <PeekEar about="new" className="ear gap-6 text-11 text-pale">
          <Dot color="#2A8CFF" />
          {state.unread}
          <span className="wd -ml-3">new</span>
        </PeekEar>
      );
    case 'day':
      return <DayEar />;
    case 'next':
      return <NextEar />;
    default:
      return null;
  }
}

function SoonEar() {
  const state = useNotch();
  const soon = soonMeeting(state);
  if (!soon) return null;
  const isAlmost = minutesUntil(soon.start, state.time) <= ALMOST_MINUTES;
  return (
    <span className="ear num gap-6 text-11 text-pale" title={soon.title}>
      <Dot color={isAlmost ? '#FFB224' : '#B26BFF'} />
      <span className="wd">{soonWords(state)}</span>
    </span>
  );
}

function NextEar() {
  const { news, time } = useNotch();
  if (!news.next) return null;
  return (
    <span className="ear num gap-5 text-11 text-pale" data-peek="next">
      <NotchFace bot={botOf(news, news.next.botId)} size={14} mood="asleep" className="sleep" />
      <span className="wd">{clockOf(news.next.at, time)}</span>
    </span>
  );
}
