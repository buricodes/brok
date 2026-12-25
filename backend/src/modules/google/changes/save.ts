import { keepUndo, saveAndTell } from '../repository.ts';
import { gridsWithResults } from '../sheet/save.ts';
import type { FileKind } from '../types.ts';
import { ChangedMeanwhile } from './errors.ts';
import { drawChange, planChange, saveChange } from './kinds.ts';
import type { OpenChange } from './open.ts';
import { endChange, showCard, waitForAnswer } from './open.ts';

function amountOf(count: number, kind: FileKind) {
  const place = kind === 'sheet' ? 'cell' : 'place';
  return count === 1 ? `1 ${place}` : `${count} ${place}s`;
}

async function saveNow(change: OpenChange) {
  const { file, plan, ask } = change;
  const undo = await saveChange(file, plan);
  Object.assign(file, { changedAt: Date.now(), changedBy: change.botId, editedAt: Date.now() });
  if (undo) keepUndo(change.id, file.id, undo);
  if (undo?.parts) ask.grids = await gridsWithResults(file, ask.grids!, undo).catch(() => ask.grids);
  saveAndTell();
  showCard(change, { undo: !!undo });
  endChange(
    change,
    'done',
    `The change is saved in ${file.name}. ${amountOf(plan.count, file.kind)} changed. The user sees it in this chat, so do not list it again.`,
  );
}

async function showOnNewest(change: OpenChange) {
  change.plan = await planChange(change.file, change.request);
  showCard(change, await drawChange(change.file, change.plan));
}

export async function save(change: OpenChange) {
  showCard(change, { status: 'saving', fault: '' });
  try {
    await saveNow(change);
  } catch (error) {
    await askAgain(change, error as Error);
  }
}

async function askAgain(change: OpenChange, error: Error) {
  let fault = error.message;
  if (error instanceof ChangedMeanwhile) {
    fault = `${error.message} Here is the change on top of the newest version.`;
    try {
      await showOnNewest(change);
    } catch (problem) {
      endChange(change, 'gone', `It was not saved: ${(problem as Error).message}`);
      return;
    }
  }
  waitForAnswer(change);
  showCard(change, { status: 'ask', fault });
}
