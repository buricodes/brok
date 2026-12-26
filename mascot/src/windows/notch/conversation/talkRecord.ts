import type { EndedTalk, TalkLine } from '@shared/talks.ts';
import { notch } from '../state/NotchStore.ts';
import { tell } from '../state/post.ts';
import { awaitsMore } from '../talk/jobs.ts';
import { talk } from './talk.ts';

const MOST_LINES = 400;
const STILL_COMING_MS = 15_000;

const unsent: EndedTalk[] = [];

let current: Omit<EndedTalk, 'endedAt'> | null = null;
let lastAt = 0;
let busyAt = 0;
let isSending = false;

export const startedAt = () => current?.startedAt ?? 0;

export function noteSaid(who: TalkLine['who'], text: string) {
  if (who === 'brok' && !current) return;
  lastAt = Date.now();
  current ??= { id: `talk_${lastAt.toString(36)}`, startedAt: lastAt, lines: [] };
  if (current.lines.length < MOST_LINES) current.lines.push({ who, text, at: lastAt - current.startedAt });
}

const isWaitingForMore = () => {
  if (awaitsMore(notch.state.news)) busyAt = Date.now();
  return Date.now() < talk.resumesUntil && Date.now() - busyAt < STILL_COMING_MS;
};

export function sendWhenOver() {
  const { isConversation, isRecording, phase } = notch.state;
  const isOver = !isConversation && !isRecording && phase === 'idle' && !talk.queue.length;
  if (current && isOver && !isWaitingForMore()) {
    unsent.push({ ...current, endedAt: lastAt });
    current = null;
  }
  void sendNext();
}
async function sendNext() {
  const [next] = unsent;
  if (!next || isSending) return;
  isSending = true;
  if (await tell('/brok/talk/ended', next)) unsent.shift();
  isSending = false;
}
