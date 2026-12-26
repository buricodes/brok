import { db } from '../../lib/store.ts';
import * as Transcript from '../../lib/transcript.ts';
import { Attention, HandOff as Handoff } from '../../modules/approvals/index.ts';
import { Arrangement, Control, Roster } from '../../modules/bots/index.ts';
import * as Inbox from '../../modules/inbox/index.ts';
import type { Agent, Row } from '../../types/data.ts';

const MOST_ROWS = 400;
const USUAL_ROWS = 120;

export const describeBot = (bot: Agent) => ({
  films: bot.films || 'auto',
  xOn: bot.xPosting,
  xMe: bot.xHandle || '',
  xLong: !!bot.xLong,
  paused: Control.isPaused(bot.id),
  hidden: !!bot.hidden && bot.id !== db.settings.mainAgentId,
  id: bot.id,
  name: bot.name,
  purpose: bot.purpose || bot.title || '',
  description: bot.description || '',
  color: bot.faceColor || bot.avatarColor || '',
  shape: bot.avatarShape || '',
  avatarUrl: bot.avatarUrl || '',
  room: bot.kind === 2,
  members: bot.memberAgentIds || [],
  createdAt: bot.createdAtMs,
  last: (db.transcripts[bot.id] ?? []).at(-1)?.body?.timestampMs || bot.createdAtMs,
});
export const describeRow = (row: Row) => ({
  seq: row.seq,
  u: row.updatedSeq,
  id: row.entryId,
  b: row.body,
});

const openHandOffs = () =>
  Object.fromEntries(
    Object.keys(db.agents)
      .map(id => [id, Handoff.current(id)])
      .filter(([, handOff]) => handOff),
  );
export const counts = () => ({ needs: Attention.listPending().length, unread: Inbox.unread() });

export function windowState() {
  Roster.ensureMainBot();
  return {
    main: db.settings.mainAgentId,
    agents: Object.values(db.agents).map(describeBot),
    arrangement: Arrangement.current(),
    live: Transcript.liveIds(),
    handoffs: openHandOffs(),
    ...counts(),
    name: db.settings.firstName || '',
  };
}

export function rowsOf(query: URLSearchParams) {
  const before = Number(query.get('before') || 0);
  const limit = Math.min(MOST_ROWS, Number(query.get('limit') || USUAL_ROWS));
  const rows = (db.transcripts[query.get('agent') ?? ''] ?? []).filter(row => !before || row.seq < before);
  return { rows: rows.slice(-limit).map(describeRow), more: rows.length > limit };
}
