import { now } from '../../../lib/store.ts';
import * as Attention from '../attention.ts';
import { currentEngine } from './engine.ts';
import { remind } from './remind.ts';
import {
  botOf,
  changeReminder,
  close,
  howOf,
  openQuestions,
  openReminder,
  remindersToday,
  rowsOf,
  saveQuestions,
  setOpen,
} from './repository.ts';
import { isDaytime, isRehearsal, LOOK_EVERY_MS, REMIND_AFTER_MS, TRY_AGAIN_MS } from './times.ts';
import { oneLine } from './words.ts';
import type { OpenQuestion } from '../types.ts';

const A_DAY_AT_MOST = 4;
const ASK_LENGTH = 600;
const busy = new Set<string>();

export function asked(agentId: string, ask?: string | null) {
  const bot = botOf(agentId);
  if (!bot || bot.kind === 2) return;
  if (!ask) return close(agentId);
  setOpen(agentId, { at: now(), ask: oneLine(ask, ASK_LENGTH), next: now() + REMIND_AFTER_MS, n: 0 });
  saveQuestions();
}

export function heard(agentId: string) {
  const shown = openReminder(agentId);
  if (shown) changeReminder(agentId, shown, { status: 'gone' });
  if (!openQuestions()[agentId]) return;
  close(agentId);
  saveQuestions();
}

function lastHeardFrom(id: string) {
  const last = rowsOf(id).findLast(
    ({ body }) => body.kind === 'message' && body.role === 'user' && !body.fromAgent,
  );
  return last?.body.timestampMs || 0;
}
const isOver = (id: string, question: OpenQuestion) =>
  !botOf(id) || howOf(id) === 'never' || lastHeardFrom(id) > question.at;
const mustWait = (id: string, question: OpenQuestion) =>
  now() < question.next ||
  busy.has(id) ||
  currentEngine()!.runningIds().includes(id) ||
  Attention.listPending().some(({ botId }) => botId === id);

async function lookAtQuestions() {
  if (!currentEngine() || !(isRehearsal() || isDaytime())) return;
  for (const [id, question] of Object.entries(openQuestions())) {
    if (isOver(id, question)) {
      close(id);
      saveQuestions();
      continue;
    }
    if (mustWait(id, question)) continue;
    if (remindersToday() >= A_DAY_AT_MOST && !isRehearsal()) return;
    busy.add(id);
    await remind(id, question)
      .catch(() => {
        question.next = now() + TRY_AGAIN_MS;
      })
      .finally(() => busy.delete(id));
  }
}

export const startLooking = () => setInterval(() => lookAtQuestions().catch(() => {}), LOOK_EVERY_MS).unref();
