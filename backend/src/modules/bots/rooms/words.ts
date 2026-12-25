import type { Agent } from '../../../types/data.ts';
import { botOf, isRoom, rowsOf } from '../repository.ts';

const MESSAGES = 30;

export const membersOf = (room: Agent) => (room.memberAgentIds || []).filter(id => botOf(id) && !isRoom(id));

export const conversation = (roomId: string) =>
  rowsOf(roomId)
    .slice(-MESSAGES * 2)
    .map(({ body }) => body)
    .filter(
      ({ kind, role, content, author, message }) =>
        (kind === 'message' && role === 'user' && content) ||
        (kind === 'send-message' && author && message?.type === 'text'),
    )
    .slice(-MESSAGES)
    .map(({ author, message, content }) =>
      author ? `${author.name}: ${message!.content}` : `User: ${content}`,
    )
    .join('\n');

export function promptFor(room: Agent, memberId: string) {
  const others = membersOf(room)
    .filter(id => id !== memberId)
    .map(id => `${botOf(id)!.name} (${botOf(id)!.purpose || 'Bot'})`);
  const company = others.length ? ' and these Bots: ' + others.join(', ') : '';
  return [
    `[Brok room “${room.name}”] You are in a group chat with the user${company}.`,
    room.description ? `What this room is for: ${room.description}` : '',
    'This is a fresh session just for this message. Use your tools if the request needs real work, then reply to the room.',
    'Reply as yourself, briefly (one to four sentences or a short list), addressed to the room. Build on what others already said instead of repeating it. Only answer what fits your job. If you have nothing useful to add, reply with exactly PASS.',
    `Conversation so far (latest last):\n${conversation(room.id)}`,
  ]
    .filter(Boolean)
    .join('\n\n');
}
