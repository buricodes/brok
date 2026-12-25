import { Store } from '@/lib/Store.ts';
import type { Mark, Marking } from './bridge.ts';
import { arrowLines, boxLine, NEAR_TOP, PAD, underLine } from './lines.ts';

const LAST_MS = 30_000;
const FADE_MS = 450;

export interface NotePlace {
  left: number;
  top: number;
  from: string;
  above?: number;
}
export interface DrawnMark {
  id: number;
  mark: Mark;
  lines: string[];
  note: NotePlace | null;
}
interface MarksState {
  drawn: DrawnMark[];
  shift: { x: number; y: number };
  isShown: boolean;
}

function draw(mark: Mark): Pick<DrawnMark, 'lines' | 'note'> {
  if (mark.kind === 'arrow') {
    const { body, head, start } = arrowLines(mark);
    const isBelow = mark.y < NEAR_TOP;
    const top = isBelow ? start.y + 8 : start.y - 36;
    const from = isBelow ? 'top center' : 'bottom center';
    return { lines: [body, head], note: { left: start.x - 40, top, from } };
  }
  const note = {
    left: mark.x,
    top: mark.y + mark.h + PAD + 8,
    from: 'top left',
    above: mark.y - PAD - 8,
  };
  if (mark.kind === 'box') return { lines: [boxLine(mark)], note };
  if (mark.kind === 'underline') return { lines: [underLine(mark)], note };
  return { lines: [], note };
}

export class Marks extends Store<MarksState> {
  #latestId = 0;
  #timer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    super({ drawn: [], shift: { x: 0, y: 0 }, isShown: false });
  }

  take = (marking: Marking | null) => {
    clearTimeout(this.#timer);
    if (!marking || marking.clear) return this.#fade();
    if (marking.replace) this.#clear();
    const { drawn, shift } = this.state;
    const added = (marking.add ?? []).map(mark => this.#place(mark, shift));
    this.set({ ...this.state, drawn: [...drawn, ...added], isShown: true });
    this.#timer = setTimeout(() => this.#fade(), marking.forMs || LAST_MS);
  };

  move = ({ dx, dy }: { dx: number; dy: number }) => {
    const { shift } = this.state;
    this.set({ ...this.state, shift: { x: shift.x + dx, y: shift.y + dy } });
  };

  #place(given: Mark, shift: MarksState['shift']): DrawnMark {
    const mark = { ...given, x: given.x - shift.x, y: given.y - shift.y };
    const { lines, note } = draw(mark);
    return { id: ++this.#latestId, mark, lines, note: mark.text ? note : null };
  }

  #fade() {
    this.set({ ...this.state, isShown: false });
    this.#timer = setTimeout(() => this.#clear(), FADE_MS);
  }

  #clear() {
    this.set({ ...this.state, drawn: [], shift: { x: 0, y: 0 } });
  }
}
