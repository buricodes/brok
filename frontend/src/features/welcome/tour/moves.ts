import { wait } from '@/lib/wait.ts';
import type { Desk } from '../desk/Desk.ts';
import { keepPlace } from '../desk/keptPlace.ts';
import { goTo } from '../desk/moves.ts';
import { targetOf } from './geometry.ts';
import { stopsFor, type TourStop } from './stops.ts';

const TRIES = 20;
const TRY_MS = 60;

export function placeTip(desk: Desk, isNew: boolean) {
  if (!desk.isAt('tour')) return;
  const { placing } = desk.now;
  const chat = document.getElementById('chatWrap')?.getBoundingClientRect();
  desk.change({ placing: { count: placing.count + 1, isNew, chat } });
}

async function untilTargetIsThere(stop: TourStop) {
  for (let tries = 0; tries < TRIES && !targetOf(stop); tries++) await wait(TRY_MS);
}

export async function showStop(desk: Desk, place: number): Promise<void> {
  if (place < 0) return goTo(desk, 'setup');
  const stop = stopsFor(desk.now.welcome)[place];
  if (!stop) return goTo(desk, 'first');
  desk.hold({ stop: place });
  if (!stop.isNotch) await desk.outside.onShowPlace(stop.page);
  const isStillHere = () => desk.isAt('tour') && desk.now.stop === place;
  if (!isStillHere()) return;
  if (stop.isNotch) await desk.notch.follow();
  else if (!stop.isExample) await untilTargetIsThere(stop);
  if (!isStillHere()) return;
  placeTip(desk, true);
  keepPlace(desk.now);
}
