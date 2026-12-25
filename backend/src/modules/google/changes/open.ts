import * as Transcript from '../../../lib/transcript.ts';
import type { Row } from '../../../types/data.ts';
import { Attention } from '../../approvals/index.ts';
import { nameOfBot } from '../repository.ts';
import type { ChangeAsk, ChangeRequest, ChangeStatus, GoogleFile, Plan } from '../types.ts';

export interface OpenChange {
  id: string;
  botId: string;
  row: Row;
  ask: ChangeAsk;
  file: GoogleFile;
  request: ChangeRequest;
  plan: Plan;
  answer(text: string): void;
}

const openChanges = new Map<string, OpenChange>();

export const openChange = (id: string) => openChanges.get(id);
const changesOf = (botId: string) => [...openChanges.values()].filter(change => change.botId === botId);

export function showCard(change: OpenChange, news: Partial<ChangeAsk>) {
  Object.assign(change.ask, news);
  Transcript.update(change.botId, change.row, {
    message: { type: 'gfile-change', ask: { ...change.ask } },
  });
}

export function waitForAnswer(change: OpenChange) {
  if (openChanges.has(change.id)) return;
  openChanges.set(change.id, change);
  const name = nameOfBot(change.botId);
  Attention.addPending({
    id: change.id,
    botId: change.botId,
    botName: name,
    kind: 'google',
    summary: change.ask.why || `It wants to change ${change.file.name}.`,
    said: `Hey, ${name} would like to change ${change.file.name}. You can look at it in its chat.`,
  });
}

export function endChange(change: OpenChange, status: ChangeStatus, answer: string) {
  openChanges.delete(change.id);
  Attention.removePending(change.id);
  showCard(change, { status, ...(status === 'done' ? {} : { fault: '' }) });
  change.answer(answer);
}

export function replaceOlder(botId: string, file: GoogleFile) {
  for (const change of changesOf(botId))
    if (change.file === file) endChange(change, 'gone', 'Replaced by a newer change.');
}

export function cancel(botId: string) {
  for (const change of changesOf(botId))
    if (change.ask.status !== 'saving') endChange(change, 'gone', 'No longer needed.');
}
