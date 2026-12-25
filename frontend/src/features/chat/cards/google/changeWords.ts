import type { FileChange } from '@shared/askCards.ts';
import type { FileKind } from '@shared/googleFiles.ts';

const KINDS: Record<FileKind, string> = { sheet: 'sheet', doc: 'document', slides: 'slides' };
const NUMBER = /^[-−+]?[£$€¥]?\s?[\d.,]+\s?(%|[£$€¥])?$/;

export const kindInWords = (kind: FileKind) => KINDS[kind];
export const isNumber = (words: string) => NUMBER.test(words);

function changedThings({ kind, count }: FileChange) {
  if (kind === 'sheet') return count === 1 ? 'One cell' : `${count} cells`;
  return count === 1 ? 'One place' : `${count} places`;
}

const asSentence = (words: string) => words && `${words.replace(/([^.!?])$/, '$1.')} `;

export function noteOf(change: FileChange, botName: string) {
  const { status, why, count, kind, always } = change;
  const things = changedThings(change);
  const notes: Record<FileChange['status'], string> = {
    ask: `${asSentence(why)}${things} ${count === 1 ? 'changes' : 'change'}, the rest stays.`,
    saving: 'Saving it now',
    done: `In the ${kindInWords(kind)} now. ${things} changed.${always ? ` From now on ${botName} changes this file without asking.` : ''}`,
    no: 'Nothing was changed.',
    gone: 'No longer needed. Nothing was changed.',
    undone: 'Undone. It is as it was before.',
    unsure: 'Brok was closed while saving. Open the file to see if it went in.',
  };
  return notes[status];
}
