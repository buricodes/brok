import * as Transcript from '../../lib/transcript.ts';
import type { Row } from '../../types/data.ts';
import { isSameCond, withWords } from './conditions.ts';
import { rowIdOf, rowOf, saveWatches } from './repository.ts';
import { short, where } from './texts.ts';
import { paces } from './timing.ts';
import type { WatchDraft } from './types.ts';

export function draftOut(draft: WatchDraft) {
  const { conds, cond } = draft;
  const offered = conds.some(one => isSameCond(one, cond)) ? conds : [cond, ...conds];
  return {
    id: draft.id,
    status: draft.status,
    kind: draft.kind,
    agentId: draft.agentId,
    name: draft.name,
    url: draft.url,
    host: draft.host || '',
    app: draft.app || '',
    where: where(draft),
    picture: draft.picture ? draft.shot : 0,
    part: draft.part || '',
    text: short(draft.text, 160),
    then: draft.then || '',
    fault: draft.fault || '',
    parts: (draft.parts || []).map(({ sig, ...part }) => ({ ...part, text: short(part.text, 120) })),
    conds: withWords(offered, draft),
    cond,
    every: draft.every,
    often: paces(draft.every),
    watchId: draft.watchId || '',
    count: draft.items?.length ?? null,
  };
}

const messageOf = (draft: WatchDraft) => ({ type: 'watch-ask', draft: draftOut(draft) });

export function showInChat(draft: WatchDraft) {
  const row: Row = Transcript.append(draft.agentId, { kind: 'send-message', message: messageOf(draft) });
  draft.row = rowIdOf(row);
  saveWatches();
}

export function refreshCard(draft: WatchDraft) {
  const row = draft.row && rowOf(draft);
  if (row) Transcript.update(draft.agentId, row, { message: messageOf(draft) });
}
