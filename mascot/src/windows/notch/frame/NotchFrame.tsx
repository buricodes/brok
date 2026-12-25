import type { ComponentType } from 'react';
import { AskView } from '../asks/AskView.tsx';
import { CardView } from '../card/CardView.tsx';
import { ClosedNotch } from '../closed/ClosedNotch.tsx';
import { DayEnd } from '../day/DayEnd.tsx';
import { DayNudge } from '../day/DayNudge.tsx';
import { WeekView } from '../day/WeekView.tsx';
import { MacView } from '../macWork/MacView.tsx';
import { MeetingAsk } from '../meeting/MeetingAsk.tsx';
import { MeetingDone } from '../meeting/MeetingDone.tsx';
import { MeetingLive } from '../meeting/MeetingLive.tsx';
import { AnswerView } from '../news/AnswerView.tsx';
import { DoneView } from '../news/DoneView.tsx';
import { OpenView } from '../open/OpenView.tsx';
import { SendView } from '../send/SendView.tsx';
import type { ViewName } from '../state/types.ts';
import { useNotch } from '../state/useNotch.ts';
import { TalkView } from '../talk/TalkView.tsx';
import { TranslateView } from '../translate/TranslateView.tsx';
import { BotView } from '../work/BotView.tsx';
import { onNotchClick, onNotchMenu, onNotchPress } from './pressing.ts';
import { useFit } from './useFit.ts';

const VIEWS: Record<ViewName, ComponentType> = {
  answer: AnswerView,
  ask: AskView,
  bot: BotView,
  card: CardView,
  closed: ClosedNotch,
  dayEnd: DayEnd,
  done: DoneView,
  mac: MacView,
  meet: MeetingLive,
  meetAsk: MeetingAsk,
  meetDone: MeetingDone,
  nudge: DayNudge,
  open: OpenView,
  send: SendView,
  talk: TalkView,
  translate: TranslateView,
  week: WeekView,
};

export function NotchFrame() {
  const state = useNotch();
  const { notch, shell, content } = useFit(state);
  const View = VIEWS[state.view];
  return (
    <div
      id="notch"
      ref={notch}
      onPointerDown={onNotchPress}
      onClick={onNotchClick}
      onContextMenu={onNotchMenu}
    >
      <div id="shell" ref={shell}>
        <div id="content" ref={content}>
          <View key={state.view} />
        </div>
      </div>
    </div>
  );
}
