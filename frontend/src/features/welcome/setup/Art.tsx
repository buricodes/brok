import type { ReactNode } from 'react';
import type { ItemId } from '@shared/welcome.ts';
import { Face } from '@/components/Face.tsx';

const LOOKS = {
  brok: { id: 'brok', name: 'Brok', color: 'magenta', shape: 'teardrop' },
  dash: { id: 'dash', name: 'Dash', color: 'green', shape: 'square' },
  penny: { id: 'penny', name: 'Penny', color: 'yellow', shape: 'flower' },
};
const PINK = 'stroke-pink-soft';
const POINTER = 'animate-welcome-pointer fill-pointer-green stroke-pointer-green';

interface SittingProps {
  bot: keyof typeof LOOKS;
  x: number;
  y: number;
  size: number;
}

function Sitting({ bot, size, ...place }: SittingProps) {
  return (
    <foreignObject {...place} width={size} height={size} className="overflow-visible stroke-none">
      <Face bot={LOOKS[bot]} mainBot="" isStill />
    </foreignObject>
  );
}

function Line({ d, className = '' }: { d: string; className?: string }) {
  return <path data-scene="line" pathLength={1} d={d} className={`welcome-drawn ${className}`} />;
}

function Dot({ x, y, r, className = '' }: { x: number; y: number; r: number; className?: string }) {
  return (
    <circle
      data-scene="pop"
      cx={x}
      cy={y}
      r={r}
      className={`origin-center [transform-box:fill-box] ${className}`}
    />
  );
}

const WAVES = [
  { delay: -80, d: 'M30 80v30' },
  { delay: -310, d: 'M48 64v62' },
  { delay: -190, d: 'M66 74v42' },
  { delay: -420, d: 'M84 50v90' },
  { delay: -120, d: 'M102 70v50' },
];

const DRAWINGS: Record<ItemId, ReactNode> = {
  brain: (
    <>
      <Sitting bot="brok" x={112} y={50} size={96} />
      <Line d="M104 92C70 92 66 40 34 40M216 92c34 0 38-52 70-52M160 44V16M104 112c-30 0-40 42-68 42M216 112c30 0 40 42 68 42" />
      <g className={PINK}>
        <Dot x={27} y={40} r={7} />
        <Dot x={293} y={40} r={7} />
        <Dot x={160} y={9} r={7} />
        <Dot x={29} y={154} r={7} />
        <Dot x={291} y={154} r={7} />
      </g>
    </>
  ),
  docker: (
    <>
      <Line d="M66 20h188a10 10 0 0 1 10 10v100a10 10 0 0 1-10 10H66a10 10 0 0 1-10-10V30a10 10 0 0 1 10-10zM140 140v22M180 140v22M118 164h84M56 44h208" />
      <Line d="M84 68h70M84 84h52M84 112h38" />
      <rect
        data-scene="pop"
        x="186"
        y="66"
        width="54"
        height="40"
        rx="6"
        className="origin-center [transform-box:fill-box]"
      />
      <Dot x={69} y={32} r={3} className={PINK} />
      <path d="M214 88l16 7-7 3-3 7z" className={POINTER} />
      <Sitting bot="dash" x={262} y={112} size={52} />
    </>
  ),
  voice: (
    <>
      <g strokeWidth={5} className={PINK}>
        {WAVES.map(({ delay, d }) => (
          <path
            key={d}
            d={d}
            className="origin-center animate-welcome-sound [transform-box:fill-box]"
            style={{ animationDelay: `${delay}ms` }}
          />
        ))}
      </g>
      <Sitting bot="brok" x={128} y={52} size={86} />
      <Line d="M232 74c10 12 10 30 0 42M250 60c18 20 18 50 0 70M268 46c26 28 26 70 0 98" />
    </>
  ),
  mac: (
    <>
      <Line d="M70 18h180a12 12 0 0 1 12 12v106H58V30a12 12 0 0 1 12-12zM36 152h248c0 10-8 14-16 14H52c-8 0-16-4-16-14z" />
      <path d="M134 18h52v8a7 7 0 0 1-7 7h-38a7 7 0 0 1-7-7z" className="fill-black" />
      <Line d="M86 60h72M86 76h100M86 92h54" />
      <Line d="M174 104c16-10 62-10 66 4 3 13-52 18-66 7-6-5 1-11 10-14" className={PINK} />
      <path d="M222 112l16 7-7 3-3 7z" className="animate-welcome-pointer fill-pink stroke-pink" />
    </>
  ),
  notes: (
    <>
      <Line d="M70 52l62 44M132 96l70-50M202 46l58 34M132 96l24 58M156 154l84-20M260 80l-20 54M132 96l-74 42" />
      <g className="fill-page">
        <Dot x={70} y={52} r={9} />
        <Dot x={202} y={46} r={8} />
        <Dot x={260} y={80} r={10} />
        <Dot x={156} y={154} r={8} />
        <Dot x={240} y={134} r={7} />
        <Dot x={58} y={138} r={7} />
        <Dot x={132} y={96} r={14} className={`fill-pink-soft ${PINK}`} />
      </g>
    </>
  ),
  email: (
    <>
      <Line d="M60 36h170a10 10 0 0 1 10 10v96a10 10 0 0 1-10 10H60a10 10 0 0 1-10-10V46a10 10 0 0 1 10-10z" />
      <Line d="M52 42l84 62a16 16 0 0 0 18 0l84-62" className={PINK} />
      <Sitting bot="penny" x={222} y={104} size={70} />
    </>
  ),
};

export function Art({ item }: { item: ItemId }) {
  return (
    <div aria-hidden="true" className="grid h-190 place-items-center low:h-120">
      <svg
        viewBox="0 0 320 190"
        strokeWidth={1.6}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-190 w-320 max-w-full fill-none stroke-disabled low:h-120"
      >
        {DRAWINGS[item]}
      </svg>
    </div>
  );
}
