import type { CSSProperties, ReactNode } from 'react';
import type { NotchBot } from '@shared/notch.ts';
import { NotchFace } from '../parts/NotchFace.tsx';

interface Spot {
  x: number;
  y: number;
}
const spot = (x: number, y: number): Spot => ({ x, y });

const ME = spot(24, 38);
const NEAR = spot(166, 35);
const UPPER = spot(262, 17);
const LOWER = spot(282, 53);
const MATES = [NEAR, UPPER, LOWER];
const EARLY = spot(78, 13);
const LOW = spot(96, 58);
const HIGH = spot(122, 16);
const UNDER = spot(212, 59);
const OVER = spot(214, 10);
const LAST = spot(322, 30);
const FACTS = [EARLY, LOW, HIGH, UNDER, OVER, LAST];

const LINKS: { from: Spot; to: Spot; kind: string }[] = [
  { from: ME, to: NEAR, kind: 'say' },
  { from: ME, to: EARLY, kind: 'think' },
  { from: ME, to: LOW, kind: 'think' },
  { from: EARLY, to: HIGH, kind: 'think' },
  { from: LOW, to: NEAR, kind: 'know' },
  { from: HIGH, to: NEAR, kind: 'know' },
  { from: NEAR, to: UPPER, kind: 'pass' },
  { from: NEAR, to: LOWER, kind: 'pass' },
  { from: NEAR, to: UNDER, kind: 'know' },
  { from: UNDER, to: LOWER, kind: 'far' },
  { from: NEAR, to: OVER, kind: 'know' },
  { from: OVER, to: UPPER, kind: 'far' },
  { from: UPPER, to: LAST, kind: 'far' },
  { from: LOWER, to: LAST, kind: 'far' },
];

const placed = ({ x, y }: Spot, more: Record<string, string | number> = {}) =>
  ({ left: x, top: y, ...more }) as CSSProperties;

const Web = ({ className }: { className: string }) => (
  <svg className={className} viewBox="0 0 340 68">
    {LINKS.map(({ from, to, kind }, place) => (
      <line key={place} className={kind} x1={from.x} y1={from.y} x2={to.x} y2={to.y} />
    ))}
  </svg>
);

interface TripProps {
  kind: string;
  from: Spot;
  to: Spot;
  children?: ReactNode;
}
const Trip = ({ kind, from, to, children }: TripProps) => (
  <i className={kind} style={placed(from, { '--x': `${to.x - from.x}px`, '--y': `${to.y - from.y}px` })}>
    {children}
  </i>
);
const Words = () => (
  <>
    <u />
    <u />
  </>
);

export const TeamGraph = ({ mates }: { mates: NotchBot[] }) => (
  <div className="wk-graph">
    <Web className="web" />
    <Web className="glow" />
    {FACTS.map((fact, place) => (
      <b key={place} style={placed(fact, { '--n': place })} />
    ))}
    {MATES.map((mate, place) => (
      <Mate key={place} bot={mates[place]} place={place} at={mate} />
    ))}
    <Trip kind="say" from={ME} to={NEAR}>
      <Words />
    </Trip>
    <Trip kind="pass" from={NEAR} to={UPPER} />
    <Trip kind="pass" from={NEAR} to={LOWER} />
    <Trip kind="back" from={UPPER} to={NEAR} />
    <Trip kind="back" from={LOWER} to={NEAR} />
    <Trip kind="answer" from={NEAR} to={ME}>
      <Words />
    </Trip>
    <s style={placed(NEAR)} />
    <s className="home" style={placed(ME)} />
  </div>
);

const Mate = ({ bot, place, at }: { bot?: NotchBot; place: number; at: Spot }) => (
  <span className={`mate m${place}`} style={placed(at)}>
    {bot ? <NotchFace bot={bot} size={place ? 22 : 36} mood={place ? 'idle' : 'listening'} /> : <em />}
  </span>
);
