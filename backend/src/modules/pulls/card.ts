import type { PullWatch } from '../../../../shared/pullWatch.ts';
import { db, rid } from '../../lib/store.ts';
import * as Transcript from '../../lib/transcript.ts';
import type { Row } from '../../types/data.ts';

const TYPE = 'pull-watch';
const ENDED = ['merged', 'closed'];

export const watchIn = (row: Row | null | undefined) =>
  row?.body.message?.type === TYPE ? (row.body.message.pull as PullWatch) : null;
export const isOver = ({ stage }: PullWatch) => ENDED.includes(stage);

export function findWatch(agentId: string, id: string) {
  const watch = watchIn(Transcript.find(agentId, id));
  if (!watch) throw new Error('That pull request is not in this chat any more.');
  return watch;
}

export function changeWatch(agentId: string, id: string, news: Partial<PullWatch>) {
  const row = Transcript.find(agentId, id);
  const watch = watchIn(row);
  if (!row || !watch) return;
  const changed = { ...watch, ...news };
  if (JSON.stringify(changed) === JSON.stringify(watch)) return;
  Transcript.update(agentId, row, { message: { type: TYPE, pull: changed } });
}

export function addWatch(agentId: string, words: Omit<PullWatch, 'id'>) {
  const id = rid('pw_');
  Transcript.append(agentId, { id, kind: 'send-message', message: { type: TYPE, pull: { id, ...words } } });
}

export const openWatches = () =>
  Object.entries(db.transcripts ?? {}).flatMap(([agentId, rows]) =>
    rows
      .map(watchIn)
      .filter(watch => watch !== null)
      .filter(watch => !isOver(watch))
      .map(watch => ({ agentId, watch })),
  );
