import { firstJobsSchema } from '@shared/helpers.ts';
import { callBrok } from '@/lib/api.ts';
import type { Desk } from '../desk/Desk.ts';
import { goTo } from '../desk/moves.ts';
import { botsAtWork, showsFirstJobs } from '../desk/state.ts';

const LOOK_AGAIN_MS = 2000;

export async function watchFirstJobs(desk: Desk) {
  clearTimeout(desk.jobsTimer);
  if (!desk.isAt('first') || !showsFirstJobs(desk.now)) return;
  const ids = botsAtWork(desk.now).map(bot => bot.id);
  const answer = await callBrok('helpers-start', { ids }, firstJobsSchema).catch(() => null);
  if (!desk.isAt('first')) return;
  if (answer) desk.change({ firstJobs: answer.bots });
  desk.jobsTimer = window.setTimeout(() => void watchFirstJobs(desk), LOOK_AGAIN_MS);
}

export async function connectMail(desk: Desk) {
  desk.hold({ item: 'email' });
  await goTo(desk, 'setup');
  desk.hold({ returnsTo: 'first' });
}
