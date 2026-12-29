import * as Approvals from '../../../modules/approvals/index.ts';
import * as MacControl from '../../../modules/mac/index.ts';
import { callService } from '../../calls/service.ts';
import type { ForBot } from '../../calls/service.ts';

const MOST_AT_ONCE = 50;

interface OneCard extends ForBot {
  entryId: string;
}

export const CARDS = {
  'mac-stop': ({ agentId }: ForBot) => ({ ok: MacControl.stop(agentId) }),
  'mac-show': ({ agentId }: ForBot) => MacControl.bringForward(agentId),
  approve: (x: { requestId: string; also?: unknown[]; resolution?: unknown }) =>
    callService('ResolveAutoReviewApproval', {
      requestId: x.requestId,
      groupRequestIds: (x.also || []).map(String).slice(0, MOST_AT_ONCE),
      resolution: Number(x.resolution) || 1,
    }),
  'rule-keep': (x: Parameters<typeof Approvals.keepRule>[0]) => Approvals.keepRule(x),
  'rule-drop': (x: Parameters<typeof Approvals.dropRule>[0]) => Approvals.dropRule(x),
  widget: ({ agentId, entryId, value }: OneCard & { value: unknown }) =>
    callService('RespondWidget', { agentId, entryId, value: String(value) }),
  'widget-dismiss': ({ agentId, entryId }: OneCard) => callService('DismissWidget', { agentId, entryId }),
  form: ({ agentId, entryId, values }: OneCard & { values?: object }) =>
    callService('SubmitUserForm', { agentId, entryId, values: values || {} }),
  'form-dismiss': ({ agentId, entryId, escalate }: OneCard & { escalate?: boolean }) =>
    callService('DismissUserForm', { agentId, entryId, mode: escalate ? 2 : 1 }),
  secret: ({ entryId, value }: { entryId: string; value?: unknown }) =>
    callService('SubmitSecret', { entryId, value: String(value || '') }),
  'draft-send': ({ agentId, entryId, imessage }: OneCard & { imessage?: object }) =>
    callService('SendDraft', { agentId, entryId, imessage: imessage || {} }),
  'draft-discard': ({ agentId, entryId }: OneCard) => callService('DiscardDraft', { agentId, entryId }),
  'handoff-end': ({ agentId, requestId, dismiss }: ForBot & { requestId: string; dismiss?: boolean }) =>
    callService('EndBoxHandoff', { agentId, requestId, trigger: dismiss ? 3 : 1 }),
};
