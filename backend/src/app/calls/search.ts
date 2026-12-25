import { db } from '../../lib/store.ts';
import type { Row, RowBody } from '../../types/data.ts';
import { onCall } from './service.ts';

const NOT_MESSAGES = 2;
const WORDS_BEFORE = 40;
const WORDS_AFTER = 80;

interface Search {
  query: string;
  agentId?: string;
  limit?: number;
  target?: number;
}

function textOf(body: RowBody) {
  if (body.kind === 'message') return body.content;
  return body.kind === 'send-message' && body.message?.type === 'text' ? body.message.content : '';
}

function matchIn(agentId: string, row: Row, wanted: string) {
  const text = textOf(row.body);
  const at = text ? text.toLowerCase().indexOf(wanted) : -1;
  if (!text || at < 0) return null;
  const end = at + wanted.length + WORDS_AFTER;
  return {
    agentId,
    entryId: row.entryId,
    seq: BigInt(row.seq),
    role: row.body.role === 'user' ? 'user' : 'assistant',
    timestampMs: BigInt(row.body.timestampMs ?? 0),
    snippet: (at > WORDS_BEFORE ? '…' : '') + text.slice(Math.max(0, at - WORDS_BEFORE), end),
  };
}

onCall('SearchTranscripts', ({ query, agentId, limit, target }: Search) => {
  const wanted = query.trim().toLowerCase();
  if (!wanted || target === NOT_MESSAGES) return { complete: true };
  const found = Object.entries(db.transcripts)
    .filter(([id]) => !agentId || id === agentId)
    .flatMap(([id, rows]) => rows.map(row => matchIn(id, row, wanted)).filter(match => !!match))
    .sort((a, b) => Number(b.timestampMs - a.timestampMs));
  return { messageMatches: found.slice(0, limit || 50), complete: true };
});
