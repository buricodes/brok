import { now } from '../../../lib/store.ts';
import * as Transcript from '../../../lib/transcript.ts';
import * as Attention from '../attention.ts';
import {
  botOf,
  changeReminder,
  close,
  countReminder,
  howOf,
  openQuestions,
  openReminder,
  saveQuestions,
} from './repository.ts';
import { DAILY_MS, TRY_AGAIN_MS } from './times.ts';
import { askForWords, tidyWords } from './words.ts';
import type { OpenQuestion, Reminder } from '../types.ts';

const FAILS_AT_MOST = 3;
const REMINDERS_AT_MOST = 7;

function tryLater(id: string, question: OpenQuestion) {
  question.next = now() + TRY_AGAIN_MS;
  question.fails = (question.fails || 0) + 1;
  if (question.fails > FAILS_AT_MOST) close(id);
}

function show(id: string, again: Reminder) {
  const shown = openReminder(id);
  if (shown) changeReminder(id, shown, { status: 'gone' });
  Transcript.append(id, { kind: 'send-message', message: { type: 'ask-again', again } });
  Attention.needs(id);
  Attention.pushAlert({
    botId: id,
    botName: botOf(id)!.name,
    title: again.title,
    message: again.text,
    kind: 'info',
    level: 'attention',
  });
}

function planNext(id: string, question: OpenQuestion) {
  question.n++;
  countReminder();
  if (howOf(id) === 'daily' && question.n < REMINDERS_AT_MOST) question.next = now() + DAILY_MS;
  else close(id);
}

export async function remind(id: string, question: OpenQuestion) {
  const judged = await askForWords(id, question);
  if (openQuestions()[id] !== question) return;
  if (!judged) tryLater(id, question);
  else if (!judged.worth) close(id);
  else {
    const words = tidyWords(judged, question);
    show(id, { status: 'ask', ...words, asked: question.at, how: howOf(id) });
    planNext(id, question);
  }
  saveQuestions();
}
