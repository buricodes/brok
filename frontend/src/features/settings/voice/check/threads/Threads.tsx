import { useEffect, useMemo, useRef, useState } from 'react';
import { drawShape } from '@shared/faces/index.ts';
import { Mascot } from '@/components/Mascot.tsx';
import { canDrawMascots, type MascotMood } from '@/lib/mascots/index.ts';
import { animateThreads, type ThreadsSource } from './animateThreads.ts';

export interface FaceLook {
  shape: string;
  color: string;
}
interface ThreadsProps {
  face: FaceLook;
  source: ThreadsSource;
}

const SIDES = ['mic', 'speaker'];
const EYES = [14, 22];
const DRAWN_SIZE = 160;

export function Threads({ face, source }: ThreadsProps) {
  const svg = useRef<SVGSVGElement>(null);
  const [mood, setMood] = useState<MascotMood>('idle');
  useEffect(() => (svg.current ? animateThreads(svg.current, source, setMood) : undefined), [source]);
  return (
    <svg
      ref={svg}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 size-full overflow-visible fill-none [stroke-linecap:round]"
    >
      <circle data-part="halo" fill={face.color} opacity=".12" className="blur-halo" />
      {SIDES.map(side => (
        <path key={side} data-part={`${side}-glow`} opacity=".22" className="stroke-pink blur-glow" />
      ))}
      {SIDES.flatMap(side => [
        <path key={`${side}-near`} data-part={`${side}-near`} strokeWidth="1.5" opacity=".92" />,
        <path
          key={`${side}-far`}
          data-part={`${side}-far`}
          strokeWidth="1.5"
          opacity=".92"
          className="stroke-thread-torn"
        />,
      ])}
      <path data-part="beads" strokeWidth="11" className="stroke-white drop-shadow-bead" />
      <path data-part="sparks" strokeWidth="3" className="stroke-spark" />
      <g data-part="face">
        {canDrawMascots() ? <SolidFace face={face} mood={mood} /> : <FlatFace face={face} />}
      </g>
    </svg>
  );
}

function SolidFace({ face, mood }: { face: FaceLook; mood: MascotMood }) {
  return (
    <foreignObject
      width={DRAWN_SIZE}
      height={DRAWN_SIZE}
      transform={`scale(${40 / DRAWN_SIZE})`}
      className="overflow-visible"
    >
      <div className="relative size-full">
        <Mascot wish={{ ...face, key: 'voice', mood, lid: 1, isStill: false }} />
      </div>
    </foreignObject>
  );
}

function FlatFace({ face: { shape, color } }: { face: FaceLook }) {
  const drawing = useMemo(() => ({ __html: drawShape(shape, color) }), [shape, color]);
  return (
    <>
      <g dangerouslySetInnerHTML={drawing} />
      <g data-part="eyes" className="fill-page">
        {EYES.map(x => (
          <rect key={x} x={x} y="13" width="4" height="8" rx="2" />
        ))}
      </g>
    </>
  );
}
