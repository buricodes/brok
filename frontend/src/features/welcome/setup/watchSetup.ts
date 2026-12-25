import type { Desk } from '../desk/Desk.ts';
import { goTo } from '../desk/moves.ts';
import { isReady, itemsOf } from '../desk/state.ts';
import { setUpNext } from './actions.ts';

const LOOK_AGAIN_MS = 900;

async function lookAgain(desk: Desk) {
  await desk.look();
  if (!desk.isOpen) return;
  const { returnsTo, item, isSettingUpAll, welcome } = desk.now;
  if (returnsTo && isReady(desk.now, item)) return goTo(desk, returnsTo);
  if (isSettingUpAll) {
    const job = welcome.items[item]?.job;
    if (!job && isReady(desk.now, item)) setUpNext(desk);
    else if (job ? job.state === 'error' : item !== 'notes') desk.hold({ isSettingUpAll: false });
    desk.draw();
  }
  watchSetup(desk);
}

export function watchSetup(desk: Desk) {
  clearTimeout(desk.setupTimer);
  if (!desk.isOpen) return;
  const { now } = desk;
  const hasJob = itemsOf(now).some(id => {
    const state = now.welcome.items[id]?.job?.state;
    return state === 'run' || state === 'you';
  });
  if (hasJob || now.isSettingUpAll)
    desk.setupTimer = window.setTimeout(() => void lookAgain(desk), LOOK_AGAIN_MS);
}
