import type { SuggestedBot } from '@shared/helpers.ts';
import { namesTogether } from '../week/words.ts';

export interface Worker {
  bot: SuggestedBot;
  name: string;
  phase: string;
  step: string;
}

const namesOf = (workers: Worker[]) => namesTogether(workers.map(worker => worker.name));
const asleepIn = (workers: Worker[]) => workers.filter(worker => worker.phase === 'mail');

export function headingOf(workers: Worker[]): [plain: string, serif: string] {
  const isTeam = workers.length > 1;
  if (asleepIn(workers).length) return ['One sign in,', isTeam ? 'and everyone starts.' : 'and it starts.'];
  const isBusy = workers.some(({ phase }) => phase === 'works' || phase === 'waits');
  const who = isTeam ? 'Everyone' : (workers[0]?.name ?? '');
  return isBusy ? [`${who} is`, 'at work.'] : [`${who} has`, 'an answer.'];
}

const readsWords = (count: number) => (count === 1 ? 'reads' : count === 2 ? 'both read' : 'all read');

export function leadOf(workers: Worker[]) {
  const asleep = asleepIn(workers);
  if (!asleep.length) return 'You can close this. What they find waits in their chats.';
  const others = workers.filter(worker => !asleep.includes(worker));
  const connect = `${namesOf(asleep)} ${readsWords(asleep.length)} your email, so connect it once.`;
  if (!others.length) return connect;
  return `${connect} ${namesOf(others)} ${others.length === 1 ? 'needs' : 'need'} nothing and can start right away.`;
}
