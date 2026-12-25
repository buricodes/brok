import { ChangedMeanwhile } from '../changes/errors.ts';
import { askGoogle } from '../request.ts';
import type { GoogleFile, TextPlan, TextUndo, WordSwap } from '../types.ts';
import { textOf } from './lines.ts';
import { timesIn } from './plan.ts';

const replaceRequest = (swap: WordSwap) => ({
  replaceAllText: { containsText: { text: swap.find, matchCase: true }, replaceText: swap.with },
});
const appendRequest = (text: string) => ({
  insertText: { text: `\n${text}`, endOfSegmentLocation: {} },
});

const write = (file: GoogleFile, requests: object[], revision?: string) =>
  askGoogle(file, `/v1/${file.kind === 'doc' ? 'documents' : 'presentations'}/${file.id}:batchUpdate`, {
    method: 'POST',
    body: { requests, ...(revision ? { writeControl: { requiredRevisionId: revision } } : {}) },
  });

async function undoFor(file: GoogleFile, { list, add }: TextPlan): Promise<TextUndo | null> {
  const back = list.map(swap => ({ find: swap.with, with: swap.find }));
  if (add) back.push({ find: add, with: '' });
  if (back.some(({ find }) => !find || /\n/.test(find))) return null;
  const { lines } = await textOf(file).catch(() => ({ lines: [] }));
  const text = lines.join('\n');
  return back.every(({ find }) => timesIn(text, find) === 1) ? { list: back } : null;
}

export async function saveText(file: GoogleFile, plan: TextPlan): Promise<TextUndo | null> {
  const requests: object[] = plan.list.map(replaceRequest);
  if (plan.add) requests.push(appendRequest(plan.add));
  await write(file, requests, plan.rev).catch((error: Error) => {
    if (/revision/i.test(error.message)) throw new ChangedMeanwhile('Somebody changed it in the meantime.');
    throw error;
  });
  return undoFor(file, plan);
}

export async function undoText(file: GoogleFile, { list }: TextUndo) {
  const { rev, lines } = await textOf(file);
  const text = lines.join('\n');
  if (list.some(({ find }) => timesIn(text, find) !== 1))
    throw new Error('That text was changed again since, so Brok left it alone.');
  await write(file, list.map(replaceRequest), rev);
}
