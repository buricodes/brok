import { callBrok } from '@/lib/api.ts';
import { isCommandPress } from '@/lib/commandKey.ts';
import { doneSchema } from '@/lib/saving.ts';
import { showStop } from '../tour/moves.ts';
import { stopsFor } from '../tour/stops.ts';
import { watchFirstJobs } from '../first/firstJobs.ts';
import { greetInTurn } from '../team/greetInTurn.ts';
import { watchSetup } from '../setup/watchSetup.ts';
import type { Desk } from './Desk.ts';
import { forgetPlace, keepPlace } from './keptPlace.ts';
import { homeOf, isReady, showsFirstJobs, type Screen } from './state.ts';

export async function goTo(desk: Desk, screen: Screen): Promise<void> {
  desk.hold({ screen, cameFrom: '', returnsTo: '', isSent: false, warning: '' });
  desk.forgetTimers();
  keepPlace(desk.now);
  if (screen === 'tour') return showStop(desk, desk.now.stop || 0);
  desk.hold({ stop: 0, isSettingUpAll: screen === 'setup' && desk.now.isSettingUpAll });
  if (screen === 'setup') desk.hold({ scenes: desk.now.scenes + 1 });
  desk.enter();
  if (screen === 'setup') void desk.look().then(() => watchSetup(desk));
  if (screen === 'first') void desk.look().then(() => watchFirstJobs(desk));
  if (screen === 'team') greetInTurn(desk);
}

export function goBack(desk: Desk) {
  const { now } = desk;
  if (now.returnsTo) return goTo(desk, now.returnsTo);
  if (now.screen === 'helpers') return goTo(desk, 'week');
  if (now.screen === 'setup')
    return goTo(desk, now.welcome.fresh && now.week.list?.length ? 'helpers' : homeOf(now));
  if (now.cameFrom) return goTo(desk, now.cameFrom);
  desk.hold({ stop: stopsFor(now.welcome).length - 1 });
  return goTo(desk, 'tour');
}

export function skip(desk: Desk) {
  const cameFrom = desk.now.screen;
  void goTo(desk, 'first');
  desk.hold({ cameFrom });
}

async function close(desk: Desk) {
  desk.leave();
  forgetPlace();
  desk.outside.onLeaving();
  await callBrok('welcome-done', {}, doneSchema).catch(() => null);
  await desk.outside.onGoHome();
}

export async function finish(desk: Desk) {
  if (!desk.isOpen) return;
  const { now } = desk;
  const startsInterview =
    (now.isOnlyItem || (showsFirstJobs(now) && !now.isSent)) &&
    now.wantsInterview &&
    isReady(now, 'brain') &&
    !now.welcome.about.met;
  await close(desk);
  if (startsInterview) await desk.outside.onInterview();
}

const TOUR_KEYS = ['ArrowRight', 'ArrowLeft', 'Escape'];

function swallow(event: KeyboardEvent) {
  event.preventDefault();
  event.stopImmediatePropagation();
}

export function pressKey(desk: Desk, event: KeyboardEvent) {
  if (!desk.isOpen) return;
  const { now } = desk;
  if (now.screen === 'tour' && !event.metaKey && !event.ctrlKey && TOUR_KEYS.includes(event.key)) {
    swallow(event);
    if (event.key === 'Escape') void goTo(desk, 'first');
    else void showStop(desk, now.stop + (event.key === 'ArrowRight' ? 1 : -1));
    return;
  }
  if (event.key === 'Escape' && now.isOnlyItem) {
    swallow(event);
    void finish(desk);
    return;
  }
  if (event.key === 'Escape' || (isCommandPress(event) && 'kfn,'.includes(event.key))) swallow(event);
}
