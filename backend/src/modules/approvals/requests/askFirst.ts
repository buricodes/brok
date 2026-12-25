import { now, rid } from '../../../lib/store.ts';
import * as Transcript from '../../../lib/transcript.ts';
import * as Attention from '../attention.ts';
import { alwaysAllowed, nameOf } from '../repository.ts';
import * as Rules from '../rules/index.ts';
import { openRequests } from './openRequests.ts';
import type { Approval, ApprovalRow, ApprovalStatus, AskRequest, Offer } from '../types.ts';

const SAID_LENGTH = 260;

const levelOf = (agentId: string, key: string) =>
  Rules.forKey(agentId, key) || (alwaysAllowed().includes(key) ? 'free' : '');

const offerOnCard = ({ what, how, set }: Offer) => ({
  what: what.map(({ text, only }) => ({ text, only: only || '' })),
  how,
  one: !!set,
});

function newCard(requestId: string, request: AskRequest): Approval {
  const { command, summary, reason, shell, offer } = request;
  return {
    requestId,
    status: 'pending',
    surface: shell ? 'shell' : 'tool',
    command,
    summary,
    title: summary,
    cardDescription: reason || summary,
    createdAtMs: now(),
    ...(offer ? { offer: offerOnCard(offer) } : {}),
  };
}

function waitForUser(agentId: string, request: AskRequest) {
  const { summary, reason, said, offer } = request;
  const requestId = rid('apr_');
  const row = Transcript.append(agentId, {
    kind: 'send-message',
    message: { type: 'auto-review-approval', approval: newCard(requestId, request) },
  }) as ApprovalRow;
  Attention.addPending({
    id: requestId,
    botId: agentId,
    botName: nameOf(agentId),
    kind: 'approval',
    requestId,
    summary: reason || summary,
    said: typeof said === 'string' ? said.slice(0, SAID_LENGTH) : '',
  });
  return new Promise<ApprovalStatus>(resolve =>
    openRequests.set(requestId, { resolve, agentId, row, offer }),
  );
}

export async function askFirst(agentId: string, request: AskRequest): Promise<boolean> {
  const { key, what } = request;
  let offer = request.offer;
  if (key) {
    const level = levelOf(agentId, key);
    if (level === 'free') return true;
    if (level === 'never') return false;
    offer ??= what ? { what: [{ text: what, m: { key } }], how: Rules.LEVELS } : null;
  }
  return (await waitForUser(agentId, { ...request, offer })) !== 'denied';
}
