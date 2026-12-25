import * as Transcript from '../../lib/transcript.ts';
import { Attention } from '../approvals/index.ts';
import type { Row } from '../../types/data.ts';
import { nameOfBot, savedRows } from './repository.ts';
import type { LoginAsk } from './types.ts';

export interface OpenAsk {
  id: string;
  agentId: string;
  row: Row;
  ask: LoginAsk;
  resolve: (answer: string) => void;
  port: number;
  page: string;
  site: string;
  isUnasked: boolean;
}

const asks = new Map<string, OpenAsk>();

export const findAsk = (id: string) => asks.get(id);
export const isOpen = ({ id }: OpenAsk) => asks.has(id);

export function patchAsk(open: OpenAsk, patch: Partial<LoginAsk>) {
  Object.assign(open.ask, patch);
  Transcript.update(open.agentId, open.row, { message: { type: 'login-ask', ask: { ...open.ask } } });
}

export function showAsk(open: OpenAsk) {
  const { id, agentId, ask } = open;
  const botName = nameOfBot(agentId);
  asks.set(id, open);
  Attention.addPending({
    id,
    botId: agentId,
    botName,
    kind: 'login',
    summary: ask.why || `It wants to sign in at ${ask.name}.`,
    said: `Hey, ${botName} would like to sign in at ${ask.name}. You can say yes in its chat.`,
  });
}

export function endAsk(open: OpenAsk, status: string, answer: string) {
  asks.delete(open.id);
  Attention.removePending(open.id);
  patchAsk(open, { status, fault: '' });
  open.resolve(answer);
}

export function endAsksOf(botId: string, answer: string) {
  for (const open of [...asks.values()]) if (open.agentId === botId) endAsk(open, 'gone', answer);
}

export function closeOldAsks() {
  for (const [botId, rows] of savedRows())
    for (const row of rows) {
      const { message } = row.body;
      const ask = message?.ask as LoginAsk | undefined;
      if (message?.type !== 'login-ask' || !['ask', 'typing'].includes(ask?.status as string)) continue;
      Transcript.update(botId, row, { message: { ...message, ask: { ...ask, status: 'gone' } } });
    }
}
