import { useEffect, useMemo, useRef } from 'react';
import { drawShape } from '@shared/faces/index.ts';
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

export function Threads({ face, source }: ThreadsProps) {
  const svg = useRef<SVGSVGElement>(null);
  const shape = useMemo(() => ({ __html: drawShape(face.shape, face.color) }), [face.shape, face.color]);
  useEffect(() => (svg.current ? animateThreads(svg.current, source) : undefined), [source]);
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
        <g dangerouslySetInnerHTML={shape} />
        <g data-part="eyes" className="fill-page">
          {EYES.map(x => (
            <rect key={x} x={x} y="13" width="4" height="8" rx="2" />
          ))}
        </g>
      </g>
    </svg>
  );
}
