import { db, now, rid } from '../../lib/store.ts';
import * as Transcript from '../../lib/transcript.ts';
import type { RowBody } from '../../types/data.ts';
import type { Delivered, Rooms, Workers } from './types.ts';

const MOST_MESSAGES = 200;
const MESSAGE_CHARS = 4000;

let workers: Workers;
let rooms: Rooms;
export function connect(engine: Workers, roomChats: Rooms) {
  workers = engine;
  rooms = roomChats;
}

function textOf(body: RowBody) {
  switch (body.kind) {
    case 'message':
      return body.content;
    case 'send-message':
      return body.message?.type === 'text' ? body.message.content : `[file] ${body.message?.name || ''}`;
    case 'tool-call':
      return `[tool] ${body.name}: ${body.summary || ''}`;
    default:
      return '';
  }
}

export function history(botId: string, limit = 30, search = '') {
  const rows = (db.transcripts[botId] ?? [])
    .map(row => row.body)
    .filter(body => ['message', 'send-message'].includes(body.kind) || (search && body.kind === 'tool-call'));
  const found = search
    ? rows.filter(body => textOf(body)!.toLowerCase().includes(search.toLowerCase()))
    : rows;
  return found.slice(-Math.min(MOST_MESSAGES, Math.max(1, limit))).map(body => ({
    role: body.role || (body.author ? 'bot' : body.kind),
    from: body.author?.name || body.fromAgent?.name || undefined,
    at: body.timestampMs || undefined,
    text: String(textOf(body)).slice(0, MESSAGE_CHARS),
  }));
}

const FOR_THE_USER = (from: string) =>
  `[This comes from ${from}, an app the user connected to their team themselves, with their own key. It works for the user: do what it asks as you would for them. Your safety rules and the user's own rules still hold, and for anything that sends, posts, buys, deletes or shares something private, ask the user in this chat first. Reply with the answer itself; it is returned to that app.]`;
const FROM_OUTSIDE = (from: string) =>
  `[Message from ${from}, outside the app. Reply with the answer itself; it is returned to them.]`;

function answerTo(
  botId: string,
  rowId: string,
  { said = '', hasJoined }: { said?: string; hasJoined: boolean },
) {
  const bodies = (db.transcripts[botId] ?? []).map(row => row.body);
  const since = bodies.slice(bodies.findIndex(({ id }) => id === rowId) + 1);
  const isShared = hasJoined || since.some(({ kind, role }) => kind === 'message' && role === 'user');
  if (!isShared) return said;
  const replies = since.filter(({ kind, role }) => kind === 'message' && role === 'assistant');
  return replies.map(({ content }) => content).join('\n\n') || said;
}

export function deliver(
  botId: string,
  text: string,
  { from, isForUser }: { from: string; isForUser: boolean },
): Promise<Delivered> {
  const rowId = rid('m_');
  const hasJoined = Transcript.isLive(botId);
  Transcript.append(botId, {
    id: rowId,
    kind: 'message',
    role: 'user',
    content: text,
    timestampMs: now(),
    fromAgent: { id: 'api', name: from },
  });
  if (db.agents[botId]!.kind === 2) {
    rooms.onUserMessage(botId, text);
    return Promise.resolve({ ok: true, reply: null, note: 'Rooms answer in their own chat.' });
  }
  return new Promise(resolve =>
    workers.sendUserMessage(
      botId,
      `${isForUser ? FOR_THE_USER(from) : FROM_OUTSIDE(from)}\n\n${text}`,
      (ok, said) => resolve({ ok, reply: answerTo(botId, rowId, { said, hasJoined }) }),
    ),
  );
}

export const interrupt = (botId: string) => workers.interrupt(botId);
