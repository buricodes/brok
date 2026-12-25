import * as Transcript from '../../lib/transcript.ts';
import { Attention } from '../approvals/index.ts';
import type { Row, RowBody } from '../../types/data.ts';
import { setBots } from './access.ts';
import { fullName } from './names.ts';
import { connectedApps, savedRows } from './repository.ts';
import type { AppAsk, AppAskCard, AskStatus } from './types.ts';

export interface OpenAsk {
  id: string;
  agentId: string;
  row: Row;
  ask: AppAsk;
  resolve(answer: string): void;
}

const STILL_OPEN = ['ask', 'wait', 'choose'];
const asks = new Map<string, OpenAsk>();

export const findAsk = (id: string) => asks.get(id);
export const keepAsk = (open: OpenAsk) => asks.set(open.id, open);

export function patchAsk(open: OpenAsk, patch: Partial<AppAsk>) {
  Object.assign(open.ask, patch);
  Transcript.update(open.agentId, open.row, { message: { type: 'app-ask', ask: { ...open.ask } } });
}

export function endAsk(open: OpenAsk, status: AskStatus, answer: string) {
  patchAsk(open, { status, fault: '' });
  asks.delete(open.id);
  Attention.removePending(open.id);
  open.resolve(answer);
}

export function endAsksOf(botId: string, answer: string) {
  for (const open of [...asks.values()]) if (open.agentId === botId) endAsk(open, 'gone', answer);
}

export function letIn(open: OpenAsk) {
  const app = connectedApps()[open.ask.app!.id]!;
  setBots(app.id, [...app.bots, open.agentId, ...open.ask.bots]);
  open.ask.bots = connectedApps()[app.id]!.bots;
  endAsk(
    open,
    'in',
    `The user connected ${fullName(app)} and you may use it now. Carry on: see what it can do with app_tools, then use_app.`,
  );
}

export function settleAsks(appId: string, isConnected: boolean, fault = '') {
  for (const open of [...asks.values()]) {
    if (open.ask.app?.id !== appId || open.ask.status !== 'wait') continue;
    if (isConnected) letIn(open);
    else patchAsk(open, { status: 'ask', fault });
  }
}

export function closeOldAsks() {
  for (const [botId, rows] of savedRows())
    for (const row of rows) {
      const message = row.body.message as AppAskCard | undefined;
      if (message?.type !== 'app-ask' || !STILL_OPEN.includes(message.ask?.status as string)) continue;
      const closed = { message: { ...message, ask: { ...message.ask, status: 'gone' } } };
      Transcript.update(botId, row, closed as Partial<RowBody>);
    }
}
