import { db, rid } from '../../lib/store.ts';
import * as Transcript from '../../lib/transcript.ts';
import type { Row } from '../../types/data.ts';
import type { Plan, StoredFilm } from './types.ts';

const TYPE = 'film-card';
const CUT_OFF = 'Brok was closed while filming';

export const filmOf = (row: Row | null | undefined): StoredFilm | null =>
  row?.body.message?.type === TYPE ? (row.body.message.film as StoredFilm) : null;

const isFromUser = (row: Row) => row.body.kind === 'message' && row.body.role === 'user' && !row.body.hidden;

function lastTry(agentId: string, title: string) {
  for (const row of [...(db.transcripts[agentId] || [])].reverse()) {
    if (isFromUser(row)) return null;
    const film = filmOf(row);
    if (film) return film.status === 'stopped' && film.title === title ? row : null;
  }
  return null;
}

export function startCard(agentId: string, { title, parts }: Plan) {
  const before = lastTry(agentId, title);
  const film: StoredFilm = {
    id: filmOf(before)?.id || rid('film_'),
    title,
    status: 'filming',
    parts: parts.map(part => ({ title: part.title })),
    at: 0,
    turn: (filmOf(before)?.turn || 0) + 1,
    why: '',
  };
  const message = { type: TYPE, film };
  const row = before
    ? Transcript.update(agentId, before, { message })
    : Transcript.append(agentId, { kind: 'send-message', message });
  return row.entryId;
}

export function changeCard(agentId: string, entryId: string, changes: Partial<StoredFilm>) {
  const row = Transcript.find(agentId, entryId);
  const film = filmOf(row);
  if (film) Transcript.update(agentId, row!, { message: { type: TYPE, film: { ...film, ...changes } } });
}

export function closeOpenCards() {
  for (const [agentId, rows] of Object.entries(db.transcripts || {}))
    for (const row of rows)
      if (filmOf(row)?.status === 'filming')
        changeCard(agentId, row.entryId, { status: 'stopped', why: CUT_OFF });
}
