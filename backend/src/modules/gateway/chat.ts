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
  return found.slice(-Math.min(MOST_MESSAGES, limit)).map(body => ({
    role: body.role || (body.author ? 'bot' : body.kind),
    from: body.author?.name || body.fromAgent?.name || undefined,
    at: body.timestampMs || undefined,
    text: String(textOf(body)).slice(0, MESSAGE_CHARS),
  }));
}

export function deliver(botId: string, text: string, from: string): Promise<Delivered> {
  Transcript.append(botId, {
    id: rid('m_'),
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
      `[Message from ${from}, outside the app. Reply with the answer itself; it is returned to them.]\n\n${text}`,
      (ok, said) => resolve({ ok, reply: said || '' }),
    ),
  );
}

export const interrupt = (botId: string) => workers.interrupt(botId);
