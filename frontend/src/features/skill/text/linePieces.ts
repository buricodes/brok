import type { SkillLineShape } from './shapeLines.ts';

export interface Piece {
  look: 'plain' | 'new' | 'gone';
  text: string;
}

const EDGES = /^(\s*)([\s\S]*?)(\s*)$/;

const withoutMarks = (text: string) => text.replace(/\*\*(?=\S)|(?<=\S)\*\*/g, '').replace(/`/g, '');

export function linePieces(line: SkillLineShape, showsGone: boolean): Piece[] {
  if (line.change === 'edited') return joined(editedPieces(line, showsGone));
  const text = withoutMarks(line.text.slice(line.markLength));
  if (line.change === 'same') return joined([{ look: 'plain', text }]);
  return [{ look: line.change === 'added' ? 'new' : 'gone', text }];
}

function editedPieces({ words = [], markLength }: SkillLineShape, showsGone: boolean) {
  const pieces: Piece[] = [];
  const add = (look: Piece['look'], text: string) => pieces.push({ look, text });
  let cut = markLength;
  let isFirst = true;
  for (const run of words) {
    if (run.isSame) {
      add('plain', withoutMarks(run.text.slice(cut)));
      cut = Math.max(0, cut - run.text.length);
      continue;
    }
    const [, before = '', gone = '', after = ''] = EDGES.exec(run.gone) ?? [];
    const [, start = '', added = '', end = ''] = EDGES.exec(isFirst ? run.added.slice(cut) : run.added) ?? [];
    cut = Math.max(0, cut - run.added.length);
    isFirst = false;
    const hasGone = showsGone && !!gone;
    if (hasGone) {
      add('plain', before);
      add('gone', withoutMarks(gone));
      add('plain', added ? ' ' : after);
    }
    if (added) {
      add('plain', hasGone ? '' : start);
      add('new', withoutMarks(added));
      add('plain', end);
    } else if (!hasGone) add('plain', start || end);
  }
  return pieces;
}

function joined(pieces: Piece[]) {
  const found: Piece[] = [];
  for (const piece of pieces) {
    const last = found.at(-1);
    if (piece.look === 'plain' && !piece.text) continue;
    if (piece.look === 'plain' && last?.look === 'plain') last.text += piece.text;
    else found.push({ ...piece });
  }
  return found;
}
