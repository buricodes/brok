import * as Transcript from '../../../lib/transcript.ts';
import type { Need, Pending, Takeover } from '../types.ts';

interface Widget {
  prompt?: string;
  multiSelect?: boolean;
  options?: { label: string; description?: string }[];
}

const MOST_OPTIONS = 6;
const APPROVAL_OPTIONS = [
  { t: 'Allow', act: 'approve', v: 1, main: true },
  { t: 'Always allow', act: 'approve', v: 3 },
  { t: 'Don’t allow', act: 'approve', v: 2 },
];
const BUTTONS: Record<string, string> = { form: 'Fill in the form', secret: 'Open chat' };

export const isForUser = ({ kind }: Pending) => kind !== 'memory';

const takeoverNeed = ({ instruction }: Takeover): Need => ({
  kind: 'handoff',
  ask: instruction || 'I need you to take over my computer for a moment.',
  opts: [{ t: 'Open the computer', act: 'computer', main: true }],
});

const approvalNeed = ({ id, said, summary }: Pending): Need => ({
  kind: 'approval',
  pid: id,
  ask: said || summary || 'I need your okay before I go on.',
  opts: APPROVAL_OPTIONS,
});

function optionsOf({ multiSelect, options = [] }: Widget) {
  if (multiSelect) return [{ t: 'Pick several in the chat', act: 'chat' }];
  return options
    .slice(0, MOST_OPTIONS)
    .map(({ label, description }) => ({ t: label, d: description || '', act: 'widget', v: label }));
}

function questionNeed(agentId: string, { id, summary }: Pending): Need {
  const widget = (Transcript.find(agentId, id)?.body.message?.widget || {}) as Widget;
  return { kind: 'question', pid: id, ask: (widget.prompt || summary)!, opts: optionsOf(widget) };
}

export function needOf(agentId: string, pending: Pending[], takeover?: Takeover | null): Need | null {
  const latest = pending.findLast(one => one.botId === agentId && isForUser(one));
  if (!latest) return takeover ? takeoverNeed(takeover) : null;
  if (latest.kind === 'approval') return approvalNeed(latest);
  if (latest.kind === 'question') return questionNeed(agentId, latest);
  return {
    kind: latest.kind,
    pid: latest.id,
    ask: latest.summary || 'I need something from you.',
    opts: [{ t: BUTTONS[latest.kind] || 'Open chat', act: 'chat', main: true }],
  };
}
