import { KIND_NAME } from '../kinds.ts';
import type {
  ChangeRequest,
  FileKind,
  GoogleFile,
  TextPiece,
  TextPlan,
  TextSpot,
  WordSwap,
} from '../types.ts';
import { textOf } from './lines.ts';

const MOST_SWAPS = 40;
const LONGEST_SHOWN = 1200;
const LONGEST_FIND_SHOWN = 80;
const LONGEST_TEXT_BETWEEN = 200;
const LONGEST_TEXT_AFTER = 100;
const SAME_WORDS = 'Two of the changes touch the same words. Make them one change.';

type FoundSwap = WordSwap & { start: number };

export const timesIn = (text: string, words: string) => text.split(words).length - 1;

function checkSwap({ find, with: becomes }: WordSwap, text: string, kind: FileKind) {
  if (!find || /\n/.test(find)) throw new Error('Each find must be a piece of one paragraph.');
  if (find === becomes) throw new Error('One of the changes changes nothing.');
  const times = timesIn(text, find);
  const shown = find.slice(0, LONGEST_FIND_SHOWN);
  if (times > 1)
    throw new Error(
      `“${shown}” is there ${times} times. Give a longer piece so it is clear which one you mean.`,
    );
  if (!times)
    throw new Error(`“${shown}” is not in the ${KIND_NAME[kind]}. Read it again and copy the text exactly.`);
}

function swapsByLine(swaps: WordSwap[], lines: string[], kind: FileKind) {
  const byLine = new Map<number, FoundSwap[]>();
  const text = lines.join('\n');
  for (const swap of swaps) {
    checkSwap(swap, text, kind);
    const line = lines.findIndex(each => each.includes(swap.find));
    const start = lines[line]!.indexOf(swap.find);
    byLine.set(line, [...(byLine.get(line) || []), { ...swap, start }]);
  }
  return byLine;
}

const touch = (one: WordSwap, other: WordSwap) =>
  one !== other && (one.with.includes(other.find) || one.find.includes(other.find));

function shortBefore(text: string, isFirst: boolean) {
  if (text.length <= LONGEST_TEXT_BETWEEN) return text;
  return isFirst ? `…${text.slice(-138).replace(/^\S*\s/, '')}` : `${text.slice(0, 90)} … ${text.slice(-90)}`;
}
const shortAfter = (text: string) =>
  text.length > LONGEST_TEXT_AFTER ? `${text.slice(0, 98).replace(/\s\S*$/, '')}…` : text;

function spotIn(line: string, swaps: FoundSwap[]): TextSpot {
  const pieces: TextPiece[] = [];
  let end = 0;
  for (const swap of swaps.sort((one, other) => one.start - other.start)) {
    if (swap.start < end) throw new Error(SAME_WORDS);
    pieces.push(
      { t: shortBefore(line.slice(end, swap.start), end === 0) },
      { was: swap.find.slice(0, LONGEST_SHOWN), now: swap.with.slice(0, LONGEST_SHOWN) },
    );
    end = swap.start + swap.find.length;
  }
  pieces.push({ t: shortAfter(line.slice(end)) });
  return { segs: pieces };
}

const givenSwaps = (replace: ChangeRequest['replace']): WordSwap[] =>
  ([] as { find?: unknown; with?: unknown }[])
    .concat(replace || [])
    .slice(0, MOST_SWAPS)
    .map(swap => ({ find: String(swap.find ?? ''), with: String(swap.with ?? '') }));

export async function planText(file: GoogleFile, asked: ChangeRequest): Promise<TextPlan> {
  const isDocument = file.kind === 'doc';
  const list = givenSwaps(asked.replace);
  const add = isDocument ? String(asked.append || '').trim() : '';
  if (!list.length && !add) throw new Error(isDocument ? 'Give replace or append.' : 'Give replace.');
  const { rev, lines } = await textOf(file);
  const byLine = swapsByLine(list, lines, file.kind);
  if (list.some(one => list.some(other => touch(one, other)))) throw new Error(SAME_WORDS);
  const spots = [...byLine]
    .sort(([one], [other]) => one - other)
    .map(([line, swaps]) => spotIn(lines[line]!, swaps));
  if (add) spots.push({ segs: [{ was: '', now: add.slice(0, LONGEST_SHOWN) }], end: true });
  return { rev, list, add, spots, count: list.length + (add ? 1 : 0) };
}
