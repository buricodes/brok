import { lookForMail } from '../clock/newMail.ts';
import type { Back } from '../mishaps/index.ts';
import { allRoutines, routineWith, save, tellWindow } from '../repository.ts';
import { runNow } from '../runs/run.ts';
import type { Hold } from '../types.ts';
import { catchUpWords } from './catchingUp.ts';

const BETWEEN_RUNS = 1500;
const BEFORE_MAIL = 2000;

const isAbout = (hold: Hold, { app, mail }: Back) =>
  !!((app && hold.app === app) || (mail && hold.mail === mail));

export function catchUp(back: Back) {
  let started = 0;
  for (const routine of allRoutines()) {
    const { id, hold } = routine;
    if (!hold || !isAbout(hold, back) || !routine.isEnabled) continue;
    if (hold.mail) {
      delete routine.hold;
      tellWindow(routine.agentId);
      continue;
    }
    const run = () => routineWith(id)?.hold && runNow(id, 'caught', catchUpWords(hold));
    setTimeout(run, BETWEEN_RUNS * started++);
  }
  if (back.mail) setTimeout(lookForMail, BEFORE_MAIL);
  save();
}
