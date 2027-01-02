import { notify } from '../../../lib/notices.ts';
import { Attention } from '../../approvals/index.ts';
import * as Inbox from '../../inbox/index.ts';
import type { InboxItem } from '../../inbox/types.ts';
import { pushAlert } from '../alerts.ts';
import { botById } from '../repository.ts';
import { routineRuns } from '../wiring.ts';
import type { BotTool, Notice } from '../types.ts';
import { text } from '../../../lib/toolInput.ts';

const MOST_ITEMS = 60;
const LONGEST_MESSAGE = 300;
const SECTIONS = [
  ['heads', 'Heads up'],
  ['errors', 'Errors'],
  ['done', 'Done'],
] as const;
const IN_FEED =
  "Saved to the user's Feed. Brok picks the best of the Feed into a daily brief, so this does not interrupt them. Set priority true only when something is worth interrupting them for right now.";
const IN_QUIET_INBOX =
  "Saved to the user's inbox (notifications from you are muted or set to important only).";

export const notifyUser: BotTool = {
  name: 'notify_user',
  description:
    'Tell the user something. Without priority it goes quietly into their Feed, and Brok picks the best of the Feed into a daily brief. Set priority true only when it is genuinely worth interrupting them now (something they must act on soon, or a find you are confident is exceptional): that lands in their inbox with a macOS notification and a spoken pop in their notch. Most finds should not be priority.',
  inputSchema: {
    type: 'object',
    required: ['message'],
    properties: {
      title: text('Short title'),
      message: text('Notification text'),
      priority: { type: 'boolean', description: 'true for something worth interrupting them for' },
    },
  },
  run: (agentId: string, { title, message, priority }: Notice) => {
    const name = botById(agentId)?.name || 'Brok';
    const level = priority ? 'attention' : 'info';
    const key = routineRuns.has(agentId) ? `routine-notify:${agentId}:${title || ''}` : null;
    Inbox.add({ botId: agentId, section: 'heads', title: title || '', message, level, key });
    if (level === 'info') return IN_FEED;
    if (!Inbox.audible(agentId, { level, section: 'heads' })) return IN_QUIET_INBOX;
    notify({ title: title || name, message, botId: agentId, botName: name });
    pushAlert(agentId, name, title || '', message, { kind: 'info', level });
    return 'Notified.';
  },
};

const timeOf = (item: InboxItem) =>
  new Date(item.at).toLocaleString('en-GB', { weekday: 'short', hour: '2-digit', minute: '2-digit' });
function lineOf(item: InboxItem) {
  const about = [
    item.title ? `, ${item.title}` : '',
    item.count > 1 ? ` (x${item.count})` : '',
    item.level === 'attention' ? ' [important]' : '',
    item.recoveredAt ? ' [recovered]' : '',
  ].join('');
  const message = String(item.message).replace(/\s+/g, ' ').slice(0, LONGEST_MESSAGE);
  return `- ${item.botName}${about}, ${timeOf(item)}: ${message}`;
}
const part = (title: string, lines: string[]) => (lines.length ? `## ${title}\n${lines.join('\n')}` : '');

export const readInbox: BotTool = {
  name: 'read_inbox',
  description:
    "Read the user's Brok inbox: what the Bots reported while they were away (heads up, errors, finished routines), plus anything waiting on them. Use when they ask what they missed, what happened, or for a catch up. Summarise briefly by importance: needs them first, then important finds, then errors that did not recover, then a one line roll up of routine results. Marks the items read unless told otherwise.",
  inputSchema: {
    type: 'object',
    properties: {
      include_read: { type: 'boolean', description: 'Also include items already read' },
      keep_unread: { type: 'boolean', description: 'Do not mark them read' },
    },
  },
  run: (agentId: string, given: { include_read?: unknown; keep_unread?: unknown }) => {
    const items = Inbox.list()
      .filter(item => given.include_read || !item.read)
      .slice(0, MOST_ITEMS);
    const waiting = Attention.listPending();
    if (!items.length && !waiting.length) return 'Nothing new in the inbox.';
    const parts = [
      part(
        'Waiting on the user',
        waiting.map(({ botName, kind, summary }) => `- ${botName} (${kind}): ${summary}`),
      ),
      ...SECTIONS.map(([section, title]) =>
        part(title, items.filter(item => item.section === section).map(lineOf)),
      ),
    ];
    if (!given.keep_unread) Inbox.markRead();
    return parts.filter(Boolean).join('\n\n');
  },
};
