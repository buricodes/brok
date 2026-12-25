import type { Idea } from '@shared/day.ts';
import type { NotchDay } from '@shared/notch.ts';
import { Button, IconButton, MainButton } from '../parts/Button.tsx';
import { CloseIcon } from '../parts/icons.tsx';
import { nth } from '../parts/order.ts';
import { PanelHead } from '../parts/PanelHead.tsx';
import type { DaySummary } from '../state/types.ts';
import { useNotch } from '../state/useNotch.ts';
import { closeDayEnd, openReport, talkAboutDay } from './dayActions.ts';
import { DayStrip } from './DayStrip.tsx';
import { clockAt, lengthOf } from './dayTimes.ts';
import { FocusRing } from './FocusRing.tsx';

const STRIP_WIDTH = 440;
const IDEAS_SHOWN = 2;

const dateWords = (time: number) =>
  new Date(time).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
const clockWords = (at: number) =>
  new Date(at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

function winOf({ longest }: NotchDay, summary: DaySummary | null) {
  const [win] = summary?.wins ?? [];
  if (win || !longest) return win ?? '';
  return `Your best stretch was ${clockAt(longest.start)} to ${clockAt(longest.end)} in ${longest.main}.`;
}

export function DayEnd() {
  const { news, daySummary, time } = useNotch();
  const { day } = news;
  if (!day) return null;
  const ideas = (daySummary?.ideas ?? [])
    .filter(({ kind, state }) => kind !== 'protect' && state !== 'dismissed')
    .slice(0, IDEAS_SHOWN);
  const win = <Win text={winOf(day, daySummary)} />;
  return (
    <>
      <PanelHead title="Your day" pose="">
        <span className="ear gap-10 font-medium text-soft">
          {dateWords(time)}
          <IconButton title="Close" aria-label="Close" onPress={closeDayEnd}>
            <CloseIcon />
          </IconButton>
        </span>
      </PanelHead>
      <div className="body dk-nb gap-16">
        <div className="in dk-title" style={nth(0)}>
          Here is how today <span className="sf text-rose">went</span>
        </div>
        <div className="dk-cols2">
          <div className="dk-colL">
            <Totals day={day} />
            <div className="in" style={nth(2)}>
              <DayStrip day={day} height={10} width={STRIP_WIDTH} />
            </div>
            {ideas.length > 0 && win}
          </div>
          <div className="dk-colR">{ideas.length > 0 ? <Ideas ideas={ideas} /> : win}</div>
        </div>
        <div className="in mt-2 flex items-center gap-8" style={nth(5)}>
          <MainButton onPress={() => openReport()}>Open full report</MainButton>
          <Button onPress={talkAboutDay}>Talk it through</Button>
          {daySummary?.at && (
            <span className="hint ml-auto">Written at {clockWords(daySummary.at)} from today's totals</span>
          )}
        </div>
      </div>
    </>
  );
}

function Totals({ day: { focus, goal, active, longest, switches } }: { day: NotchDay }) {
  return (
    <div className="in flex items-center gap-14" style={nth(1)}>
      <div className="dk-ringbox">
        <FocusRing
          size={78}
          stroke={7}
          share={(focus / goal) * 100}
          label={`${lengthOf(focus)} focused, goal ${lengthOf(goal)}`}
        />
        <div>
          <b className="num">{lengthOf(focus)}</b>
          <span>focused</span>
        </div>
      </div>
      <div className="dk-minis">
        <Total value={lengthOf(active)} name="on your Mac" />
        <Total value={longest ? lengthOf(longest.end - longest.start) : 'None'} name="longest stretch" />
        <Total value={String(switches)} name="app switches" />
      </div>
    </div>
  );
}
const Total = ({ value, name }: { value: string; name: string }) => (
  <div className="dk-mini">
    <b className="num">{value}</b>
    <span>{name}</span>
  </div>
);

const Win = ({ text }: { text: string }) =>
  text && (
    <div className="in flex items-center gap-10 text-13 text-bright" style={nth(3)}>
      <DayTick size={18} />
      <span>{text}</span>
    </div>
  );

export const DayTick = ({ size }: { size: number }) => (
  <span className="dk-check" style={{ width: size, height: size }}>
    <svg width={size * 0.56} height={size * 0.56} viewBox="0 0 13 13" aria-hidden="true">
      <path
        d="M2 7l3 3 6-7"
        stroke="#000"
        strokeWidth="2.4"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  </span>
);

const Ideas = ({ ideas }: { ideas: Idea[] }) => (
  <div className="in flex flex-col gap-10" style={nth(4)}>
    <div className="dk-cap">{ideas.length === 1 ? 'One idea' : 'Two ideas'} for tomorrow</div>
    {ideas.map(({ id, title, body, gainText }, place) => (
      <div key={id} className="dk-idea">
        <span className="n">{place + 1}</span>
        <p>
          {title}. <span>{body}</span>
        </p>
        {gainText && <em className="num">{gainText.replace(/ back$/, '')}</em>}
      </div>
    ))}
  </div>
);
