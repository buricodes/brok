import * as Transcript from '../../lib/transcript.ts';
import { Forms, HandOff as Handoff, Questions as Asks, Secrets } from '../../modules/approvals/index.ts';
import * as Engine from '../../modules/engine/index.ts';
import * as Drafts from '../../modules/messages/index.ts';
import { onCall } from './service.ts';
import type { ForBot } from './service.ts';

const ESCALATED = [2, 'ESCALATED'];
const NOT_CONNECTED =
  'This kind of message can only be sent through a connected account, which Brok does not have yet.';

interface OneCard extends ForBot {
  entryId: string;
}
type SentDraft = OneCard & { imessage?: Parameters<typeof Drafts.send>[2] };

onCall('RespondWidget', ({ agentId, entryId, value }: OneCard & { value: string }) => {
  Transcript.append(agentId, { kind: 'message', role: 'user', content: value, replyTo: entryId });
  if (!Asks.answer(agentId, value, entryId)) Engine.sendUserMessage(agentId, value);
  return { accepted: true };
});
onCall('DismissWidget', ({ agentId, entryId }: OneCard) => {
  Asks.answer(agentId, '(the user dismissed the question)', entryId);
  return {};
});

onCall('SubmitUserForm', ({ agentId, entryId, values }: OneCard & { values?: Record<string, unknown> }) => {
  const texts = Object.fromEntries(
    Object.entries(values || {}).map(([name, value]) => [name, String(value)]),
  );
  return { accepted: Forms.submit(agentId, entryId, texts) };
});
onCall('DismissUserForm', ({ agentId, entryId, mode }: OneCard & { mode: number | string }) => {
  Forms.dismiss(agentId, entryId, ESCALATED.includes(mode) ? 'escalated' : 'dismissed');
  return { accepted: true };
});
onCall('SubmitSecret', ({ entryId, value }: { entryId: string; value: string }) => ({
  accepted: Secrets.submit(entryId, value),
}));

onCall('GetIMessageDraftSender', () => Drafts.senderReady());
onCall('SendDraft', async ({ agentId, entryId, imessage }: SentDraft) =>
  imessage
    ? Drafts.send(agentId, entryId, imessage)
    : { accepted: false, refusal: { message: NOT_CONNECTED } },
);
onCall('DiscardDraft', ({ agentId, entryId }: OneCard) => Drafts.discard(agentId, entryId));

onCall('EndBoxHandoff', (ended: ForBot & { requestId: string; trigger: number }) => ({
  dispatched: Handoff.end(ended.agentId, ended.requestId, ended.trigger),
}));
