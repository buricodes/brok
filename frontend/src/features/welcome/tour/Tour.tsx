import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react';
import type { WelcomeState } from '../desk/state.ts';
import { EASE_TRAVEL, move, swapIn } from '../parts/motion.ts';
import type { ScreenProps } from '../screenProps.ts';
import { Example } from './Example.tsx';
import { placeBeside, placeUnderNotch, targetOf, TIP_WIDTH, type TipPlace } from './geometry.ts';
import { placeTip } from './moves.ts';
import { stopsFor, type TourStop } from './stops.ts';
import { Tip } from './Tip.tsx';

const LINE = [
  { strokeDashoffset: 1, opacity: 0 },
  { opacity: 1, offset: 0.05 },
  { strokeDashoffset: 0, opacity: 1 },
];
const PEN = 'welcome-drawn';

const middle = (): TipPlace => ({
  spot: null,
  tip: [window.innerWidth / 2 - TIP_WIDTH / 2, window.innerHeight / 2 - 100],
});

function measure({ notch }: WelcomeState, stop: TourStop, tipHeight: number): TipPlace {
  const size = { width: window.innerWidth, height: window.innerHeight };
  if (stop.isNotch && notch)
    return placeUnderNotch(notch, tipHeight, size, {
      x: window.screenX,
      y: window.screenY,
      outerHeight: window.outerHeight,
    });
  return placeBeside(targetOf(stop), stop.side, tipHeight, size);
}

function drawIn(root: Element) {
  const pen = (part: string) => root.querySelector(`[data-pen=${part}]`);
  move(pen('line'), LINE, 420, 380, EASE_TRAVEL);
  move(pen('head'), LINE, 160, 760);
  move(pen('loop'), LINE, 620, 440, EASE_TRAVEL);
  swapIn(root.querySelector('[data-tip=words]'));
  root.querySelector<HTMLElement>('[data-tip=next]')?.focus({ preventScroll: true });
}

function useTipPlace(state: WelcomeState, stop: TourStop) {
  const root = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState(middle);
  const [drawn, setDrawn] = useState(0);
  const { count, isNew } = state.placing;
  const measureAgain = useEffectEvent(() => {
    const tip = root.current?.querySelector<HTMLElement>('[data-tip=box]');
    if (!tip) return;
    setPlace(measure(state, stop, tip.offsetHeight));
    if (isNew) setDrawn(count);
  });
  useLayoutEffect(() => measureAgain(), [count]);
  useLayoutEffect(() => {
    if (drawn && root.current) drawIn(root.current);
  }, [drawn]);
  return { root, place };
}

function Pen({ place }: { place: TipPlace }) {
  if (!place.arrow) return null;
  return (
    <svg
      aria-hidden="true"
      strokeWidth={3}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="pointer-events-none absolute inset-0 size-full fill-none stroke-pink-soft"
    >
      {place.loop && <path data-pen="loop" pathLength={1} d={place.loop} className={PEN} />}
      {!place.isTight && (
        <g className="max-wide:hidden">
          <path data-pen="line" pathLength={1} d={place.arrow} className={PEN} />
          <path data-pen="head" pathLength={1} d={place.head} className={PEN} />
        </g>
      )}
    </svg>
  );
}

function Spot({ spot }: { spot: TipPlace['spot'] }) {
  const { x, y, w, h } = spot ?? { x: -60, y: -60, w: 1, h: 1 };
  return (
    <div
      style={{ left: x, top: y, width: w, height: h }}
      className="absolute rounded-panel shadow-spot welcome-spot-motion"
    />
  );
}

export function Tour({ desk, state }: ScreenProps) {
  const stops = stopsFor(state.welcome);
  const stop = stops[state.stop] ?? stops[0];
  if (!stop) return null;
  return <Stop desk={desk} state={state} stop={stop} count={stops.length} />;
}

function Stop({ desk, state, stop, count }: ScreenProps & { stop: TourStop; count: number }) {
  const { root, place } = useTipPlace(state, stop);
  useEffect(() => {
    const placeAgain = () => placeTip(desk, false);
    window.addEventListener('resize', placeAgain);
    return () => window.removeEventListener('resize', placeAgain);
  }, [desk]);
  return (
    <div ref={root}>
      <Example desk={desk} state={state} stop={stop} />
      <Spot spot={place.spot} />
      <Pen place={place} />
      <Tip desk={desk} state={state} stop={stop} count={count} at={place.tip} />
    </div>
  );
}
