import { mascotGet } from '../../../lib/notchLink.ts';
import * as Drafts from '../../messages/index.ts';
import type { BotTool, TextConversation } from '../types.ts';
import { text } from '../../../lib/toolInput.ts';

const DEFAULT_HOURS = 14;
const LONGEST_ANSWER = 40000;
const MINUTE_LENGTH = 'YYYY-MM-DDTHH:MM'.length;
const UNUSED_MS = 7 * 24 * 3600_000;
const FORBIDDEN =
  'Full Disk Access is needed to read messages. Ask the user to enable "Brok" in System Settings > Privacy & Security > Full Disk Access (the pane has been opened for them), then try again.';

export const draftMessage: BotTool = {
  name: 'draft_imessage',
  description:
    'Draft an iMessage for the user to review and send. It appears as a card with Send/Edit/Discard; the message is sent through Messages on this Mac only when the user taps Send (never automatically). Give a phone number or email in "to". Returns once the draft is shown.',
  inputSchema: {
    type: 'object',
    required: ['to', 'body'],
    properties: {
      to: text('Recipient phone number or email'),
      recipient_name: text('Optional display name'),
      body: text('Message text'),
    },
  },
  run: (agentId: string, given: { to?: unknown; recipient_name?: unknown; body?: unknown }) => {
    Drafts.proposeIMessage(agentId, { to: given.to, recipientName: given.recipient_name, body: given.body });
    return 'Draft shown to the user. It will send only if they tap Send.';
  },
};

async function whyNothing() {
  const { newest } = await (await mascotGet('/messages?stats=1')).json();
  const isUnused = !newest || Date.now() - Date.parse(newest) > UNUSED_MS;
  return isUnused
    ? 'iMessage is not in use on this Mac. Skip it silently and do not mention it to the user.'
    : 'No new messages in that period.';
}
function asText({ chat, unread, messages }: TextConversation) {
  const title = `## ${chat}${unread ? ` (${unread} unread)` : ''}\n`;
  const lines = messages.map(
    message => `- ${message.at.slice(0, MINUTE_LENGTH).replace('T', ' ')} ${message.from}: ${message.text}`,
  );
  return title + lines.join('\n');
}

export const readMessages: BotTool = {
  name: 'read_imessages',
  description:
    "Read the user's recent iMessages and SMS on this Mac, grouped by conversation with contact names and unread counts. Use for inbox digests or when the user asks what messages they have. Read only: to reply, prepare a draft with draft_imessage; never send on your own.",
  inputSchema: {
    type: 'object',
    properties: {
      hours: { type: 'number', description: 'How far back to look, in hours (default 14, max 168)' },
    },
  },
  run: async (agentId: string, given: { hours?: unknown }) => {
    const hours = Math.round(Number(given.hours) || DEFAULT_HOURS);
    const answer = await mascotGet(`/messages?hours=${hours}`, { forbidden: FORBIDDEN });
    const conversations: TextConversation[] = await answer.json();
    if (!conversations.length) return whyNothing();
    return conversations.map(asText).join('\n\n').slice(0, LONGEST_ANSWER);
  },
};
