import type { PullRequest } from '@shared/links.ts';

export type Tone = 'plain' | 'good' | 'bad' | 'merged' | 'warning';
export interface RequestState {
  tone: Tone;
  title: string;
  note?: string;
}

export const counted = (count: number, one: string, many: string) =>
  `${count.toLocaleString('en-GB')} ${count === 1 ? one : many}`;

function passedWords(total: number) {
  if (!total) return 'It has no checks';
  return total === 1 ? 'Its check passed' : `All ${total} checks passed`;
}

export function requestState({ state, checks }: PullRequest): RequestState {
  const { ok, bad, busy, failed } = checks;
  const total = ok + bad + busy;
  if (state === 'merged') return { tone: 'merged', title: 'Merged' };
  if (state === 'closed') return { tone: 'bad', title: 'Closed without merging' };
  if (bad) return { tone: 'warning', title: counted(bad, 'check failed', 'checks failed'), note: failed };
  if (busy) return { tone: 'plain', title: 'Checks are running', note: `${ok} of ${total} passed` };
  return state === 'draft'
    ? { tone: 'plain', title: 'Still a draft', note: passedWords(total) }
    : { tone: 'good', title: 'Ready for you', note: passedWords(total) };
}
