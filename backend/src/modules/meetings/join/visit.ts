import { now } from '../../../lib/store.ts';
import { Attention } from '../../approvals/index.ts';
import { finish } from '../finish.ts';
import * as Live from '../live/index.ts';
import { leadBot, ownerName } from '../repository.ts';
import { computerForCalls } from './computer.ts';
import { openCallTab } from './callTab.ts';
import { CONTROLS } from './callWords.ts';
import { goIn } from './goIn.ts';
import { saveSeat } from './seats.ts';
import { sitIn } from './sitIn.ts';
import { CannotJoin, type Call, type Visit } from './types.ts';
import { changeVisit, setVisit, visitNow } from './visitNow.ts';
import { wait } from '../../../lib/wait.ts';

const LAST_CLICK_MS = 400;

const tell = (title: string, message: string) => {
  const { id, name } = leadBot();
  Attention.pushAlert({ botId: id, botName: name, title, message });
};

async function attend(visit: Visit) {
  const bot = leadBot().name;
  const owner = ownerName() || 'someone';
  const computer = await computerForCalls();
  try {
    if (visit.isLeaving) return false;
    computer.hold();
    const tab = await openCallTab(computer.port);
    const ears = computer.openEars();
    try {
      if (!(await goIn(tab, visit, `${bot}, for ${owner}`, computer.hold))) return false;
      if (Live.current()) throw new CannotJoin(`${bot} already writes notes for another meeting`);
      Live.start({ title: visit.title, host: 'visit', link: visit.link });
      const live = Live.current()!;
      ears.onSound(Live.listenInside(live));
      changeVisit({ state: 'in' });
      await sitIn(tab, visit, live, { bot, owner }, computer.hold);
      await tab.press(CONTROLS.leave).catch(() => false);
      await wait(LAST_CLICK_MS);
      if (Live.current() === live) await finish();
      return true;
    } finally {
      ears.close();
      await tab.close();
    }
  } finally {
    await computer.rest();
  }
}

export async function visitCall(call: Call) {
  if (visitNow()) throw new Error(`${leadBot().name} is already in a meeting`);
  const visit: Visit = {
    ...call,
    ...{ state: 'joining', why: '', mayAnswer: call.seat === 'away', isLeaving: false },
  };
  setVisit(visit);
  let why = '';
  try {
    const wasThere = await attend(visit);
    if (wasThere && visit.seat === 'away')
      tell(visit.title, 'I was there for you. The notes are on their way.');
  } catch (error) {
    why = error instanceof CannotJoin ? error.message : 'Something went wrong on the way into the call';
    if (!(error instanceof CannotJoin)) console.error('meeting visit:', (error as Error).message);
    tell(visit.title, `I could not get into the call. ${why}.`);
  } finally {
    saveSeat(visit.key, {
      doneFor: visit.start || now(),
      why,
      sentOutAt: visit.isLeaving ? now() : undefined,
    });
    setVisit(null);
  }
}

export function leave() {
  const visit = visitNow();
  if (visit) changeVisit({ isLeaving: true, state: 'leaving' });
}
