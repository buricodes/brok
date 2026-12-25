import * as Transcript from '../../../lib/transcript.ts';
import type { RowBody } from '../../../types/data.ts';
import { allChats } from '../repository.ts';
import type { ChangeCard, ChangeStatus } from '../types.ts';

const AFTER_RESTART: Partial<Record<ChangeStatus, ChangeStatus>> = { ask: 'gone', saving: 'unsure' };

export function endInterruptedChanges() {
  for (const [botId, rows] of allChats())
    for (const row of rows) {
      const card = row.body.message as ChangeCard | undefined;
      const status = card?.type === 'gfile-change' && AFTER_RESTART[card.ask?.status];
      if (!status) continue;
      Transcript.update(botId, row, {
        message: { ...card, ask: { ...card.ask, status } },
      } as Partial<RowBody>);
    }
}
