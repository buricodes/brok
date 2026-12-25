import { db } from '../../lib/store.ts';
import { haiku } from '../memory/index.ts';
import type { RowBody } from '../../types/data.ts';

const KEEP = 300;
const cache = new Map<string, string[]>();
const busy = new Map<string, Promise<string[]>>();

const SYSTEM = `You suggest what the user might tap next in a chat with their AI helper.
Read the end of the chat and give 2 or 3 short replies the user could send next, in their voice, as they would type them: casual, lowercase is fine, 2 to 8 words each, UK English, no dashes, no emoji.
Each must move things forward in a different way (go deeper, take the next step, change direction). Never repeat what was already asked. Never thank or greet.
If the last message is a plain answer that needs nothing more, or a question only the user can answer with their own facts, return an empty list.
Reply with JSON only: {"replies":["...","..."]}`;

function textOf({ kind, content, message }: RowBody) {
  if (kind === 'message') return content;
  return kind === 'send-message' && message?.type === 'text' ? message.content : '';
}

function lastTurns(agentId: string) {
  const rows = (db.transcripts[agentId] ?? []).filter(({ body }) => textOf(body));
  return rows
    .slice(-6)
    .map(({ body }) => `${body.role === 'user' ? 'User' : 'Helper'}: ${String(textOf(body)).slice(0, 1500)}`)
    .join('\n\n');
}

function remember(rowId: string, replies: string[]) {
  cache.set(rowId, replies);
  if (cache.size > KEEP) cache.delete(cache.keys().next().value!);
  return replies;
}

export async function forRow(agentId: string, rowId: string): Promise<string[]> {
  if (cache.has(rowId)) return cache.get(rowId)!;
  if (busy.has(rowId)) return busy.get(rowId)!;
  const rows = db.transcripts[agentId] ?? [];
  const last = [...rows].reverse().find(({ body }) => textOf(body));
  if (!last || last.entryId !== rowId || last.body.role === 'user' || last.body.isStreaming) return [];
  const job = haiku(SYSTEM, lastTurns(agentId))
    .then(out => {
      const answer = JSON.parse(out.slice(out.indexOf('{'), out.lastIndexOf('}') + 1));
      const replies = (Array.isArray(answer.replies) ? answer.replies : [])
        .map((reply: unknown) => String(reply).replace(/[—–]/g, ',').trim())
        .filter((reply: string) => reply && reply.length <= 80)
        .slice(0, 3);
      return remember(rowId, replies);
    })
    .catch(() => [])
    .finally(() => busy.delete(rowId));
  busy.set(rowId, job);
  return job;
}
