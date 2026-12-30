import {
  ButtonShape,
  RingShape,
  ShapeRow,
  SquareShape,
  TrackShape,
  Words,
} from '@/components/waiting/shapes.tsx';
import { Waiting } from '@/components/waiting/Waiting.tsx';
import { Section, SideBySide } from './parts/Section.tsx';
import { FocusValues, Tile, Tiles } from './parts/Tiles.tsx';

const RUNS = [
  [12, 9],
  [21, 3],
  [24, 2],
  [30, 3],
  [33, 1],
];
const VALUES = [
  { name: 'On your Mac', value: [26, 46], note: [30, 42] },
  { name: 'Longest stretch', value: [26, 46], note: [34, 12, 34] },
  { name: 'App switches', value: [18], note: [48, 58] },
  { name: 'Away', value: [26, 46], note: [22, 12, 60] },
];
const LEGEND = [70, 80, 68, 54];
const DISPLAYS = [RUNS.slice(0, 1), RUNS.slice(0, 4)];
const WENT = [
  { name: 50, bar: 100, time: 41 },
  { name: 58, bar: 66, time: 21 },
  { name: 46, bar: 36, time: 29 },
];
const APPS = [
  { name: 55, kind: 92, time: 50 },
  { name: 58, kind: 102, time: 19 },
  { name: 36, kind: 86, time: 30 },
];
const DAY_BARS = [40, 72, 58, 90, 66, 24, 48];

const TimeLine = ({ runs, height }: { runs: number[][]; height: string }) => (
  <TrackShape className={height}>
    {runs.map(([start, width]) => (
      <i
        key={start}
        style={{ left: `${start}%`, width: `${width}%` }}
        className="absolute inset-y-0 breathes rounded-mark bg-fill"
      />
    ))}
  </TrackShape>
);

const LaneShape = () => (
  <div className="text-day-note">
    <div>
      <Words sizes={[34]} />
    </div>
    <div className="text-day-tiny">
      <Words look="small" sizes={[42]} />
    </div>
  </div>
);

const Values = () => (
  <Tiles>
    <div className="flex min-w-0 items-center gap-14 pe-20">
      <RingShape size={56} />
      <FocusValues
        name="Focused"
        value={<Words look="hero" sizes={[34, 58]} />}
        note={<Words sizes={[44, 40]} />}
      />
    </div>
    {VALUES.map(({ name, value, note }) => (
      <Tile
        key={name}
        name={name}
        value={<Words look="figure" sizes={value} />}
        note={<Words sizes={note} />}
      />
    ))}
  </Tiles>
);

const HourByHour = () => (
  <Section
    title="Hour by hour"
    aside={
      <span className="flex gap-6">
        {LEGEND.map((width, place) => (
          <ButtonShape key={place} isPill width={width} className="h-24" />
        ))}
      </span>
    }
  >
    <div className="mt-14 grid grid-cols-[132px_minmax(0,1fr)] items-center gap-x-14 gap-y-8 text-day-note text-text-soft">
      <div>Focus</div>
      <div className="h-22" />
      <div className="font-semibold text-text">
        In front
        <small className="block text-day-tiny font-normal text-text-faint">What had focus</small>
      </div>
      <TimeLine runs={RUNS} height="h-22" />
      <div className="col-span-full mt-6 mb-2 h-1 bg-line" />
      <div className="col-span-full mt-2 text-day-tiny font-semibold tracking-lane text-text-faint uppercase">
        On screen, per display
      </div>
      {DISPLAYS.map((runs, place) => (
        <div key={place} className="contents">
          <LaneShape />
          <TimeLine runs={runs} height="h-10" />
        </div>
      ))}
    </div>
  </Section>
);

const TimeWent = () => (
  <Section
    isInRow
    title="Where the time went"
    note="Time in front, by category. Brok sorts apps and sites; you can change any of them."
  >
    <div className="mt-12 flex flex-col gap-2">
      {WENT.map(({ name, bar, time }, row) => (
        <ShapeRow key={name} row={row}>
          <div className="grid h-34 grid-cols-[112px_minmax(0,1fr)_116px] items-center gap-12">
            <Words sizes={[8, name]} />
            <i style={{ width: `${bar}%` }} className="block h-8 breathes rounded-bar bg-fill" />
            <Words sizes={[time]} />
          </div>
        </ShapeRow>
      ))}
    </div>
  </Section>
);

const AppsAndSites = () => (
  <Section isInRow title="Apps and sites">
    <div className="mt-10 flex flex-col">
      {APPS.map(({ name, kind, time }, row) => (
        <ShapeRow key={name} row={row}>
          <div className="grid min-h-48 grid-cols-[30px_minmax(0,1fr)_auto_64px] items-center gap-12 py-4">
            <SquareShape size={28} />
            <div className="min-w-0">
              <div className="text-day-words">
                <Words sizes={[name]} />
              </div>
              <div className="text-day-label">
                <Words look="small" sizes={[36, 14, 28]} />
              </div>
            </div>
            <ButtonShape isPill width={kind} className="h-26" />
            <span className="text-end">
              <Words sizes={[time]} />
            </span>
          </div>
        </ShapeRow>
      ))}
    </div>
  </Section>
);

const EachDay = () => (
  <Section title="Each day">
    <div className="mt-20 flex h-200 items-end gap-24">
      {DAY_BARS.map((height, place) => (
        <ShapeRow key={place} row={place}>
          <i style={{ height: `${height}%` }} className="block flex-1 breathes rounded-small bg-fill" />
        </ShapeRow>
      ))}
    </div>
  </Section>
);

interface WaitingDayProps {
  isWeek: boolean;
  onTryAgain: () => void;
}

export const WaitingDay = ({ isWeek, onTryAgain }: WaitingDayProps) => (
  <Waiting what={isWeek ? 'your week' : 'your day'} onTryAgain={onTryAgain}>
    {isWeek ? (
      <EachDay />
    ) : (
      <>
        <Values />
        <HourByHour />
        <SideBySide>
          <TimeWent />
          <AppsAndSites />
        </SideBySide>
      </>
    )}
  </Waiting>
);
