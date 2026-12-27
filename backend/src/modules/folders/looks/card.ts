import * as Transcript from '../../../lib/transcript.ts';
import { db } from '../../../lib/store.ts';
import type { WorkCard } from '../../../../../shared/folders.ts';
import type { Row } from '../../../types/data.ts';

const TYPE = 'work-card';

const cardOf = ({ body }: Row) => (body.message?.type === TYPE ? (body.message.work as WorkCard) : null);

export const addCard = (agentId: string, work: WorkCard) =>
  Transcript.append(agentId, { kind: 'send-message', message: { type: TYPE, work } }).entryId;

export function changeCard(agentId: string, rowId: string, news: Partial<WorkCard>) {
  const row = Transcript.find(agentId, rowId);
  const work = row && cardOf(row);
  if (work) Transcript.update(agentId, row, { message: { type: TYPE, work: { ...work, ...news } } });
}

export function changeCards(folderId: string, change: (work: WorkCard) => Partial<WorkCard> | null) {
  for (const [agentId, rows] of Object.entries(db.transcripts))
    for (const row of rows) {
      const work = cardOf(row);
      const news = work?.folderId === folderId && change(work);
      if (news) changeCard(agentId, row.entryId, news);
    }
}

export function closeOpenCards() {
  for (const [agentId, rows] of Object.entries(db.transcripts))
    for (const row of rows)
      if (cardOf(row)?.isPicturing) changeCard(agentId, row.entryId, { isPicturing: false });
}
