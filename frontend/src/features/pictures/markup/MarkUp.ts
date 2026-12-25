import { wordsOf } from '@/lib/saving.ts';
import { Store } from '@/lib/Store.ts';
import { loadPicture } from './loadPicture.ts';
import { NOT_SENT, sendMarks } from './sendMarks.ts';
import {
  addLine,
  addPin,
  emptySheet,
  joinsLastMark,
  keepSheet,
  openSheet,
  whatIsMissing,
  withNote,
  withoutLast,
  type NoteId,
  type Point,
  type Sheet,
} from './sheet.ts';

export interface Picture {
  address: string;
  name: string;
  width: number;
  height: number;
}
export interface NewPicture {
  address: string;
  name: string;
  at: number;
}
export type MarkUpNews =
  { kind: 'pictures'; agentId: string; pictures: NewPicture[] } | { kind: 'work'; agentId: string };

export interface MarkUpState {
  stage: 'mark' | 'busy' | 'done' | 'none';
  view: 'now' | 'old';
  tool: 'draw' | 'pin';
  picture: Picture;
  oldAddress: string;
  sheet: Sheet;
  turn: number;
  isFresh: boolean;
  isSending: boolean;
  fault: string;
  focus: { note: NoteId } | null;
}

const MOST_MARKS = 12;
const REST_MS = 1200;

export class MarkUp extends Store<MarkUpState> {
  #agentId: string;
  #isWorking: () => boolean;
  #sentAt = 0;
  #ending?: ReturnType<typeof setTimeout>;
  static #lastId = 0;

  constructor(agentId: string, picture: Picture, isWorking: () => boolean) {
    super({
      stage: 'mark',
      view: 'now',
      tool: 'draw',
      picture,
      oldAddress: picture.address,
      sheet: openSheet(picture.address),
      turn: 0,
      isFresh: false,
      isSending: false,
      fault: '',
      focus: null,
    });
    this.#agentId = agentId;
    this.#isWorking = isWorking;
  }

  #change(changes: Partial<MarkUpState>) {
    this.set({ ...this.state, ...changes });
  }

  #changeSheet(sheet: Sheet, changes: Partial<MarkUpState> = {}) {
    this.#change({ sheet: keepSheet(this.state.picture.address, sheet), ...changes });
  }

  choose = (tool: MarkUpState['tool']) => this.#change({ tool });
  write = (id: NoteId, text: string) => this.#changeSheet(withNote(this.state.sheet, id, text));
  undo = () => this.#changeSheet(withoutLast(this.state.sheet));
  drop = (id: number) => {
    const { marks, all } = this.state.sheet;
    this.#changeSheet({ all, marks: marks.filter(mark => mark.id !== id) });
  };

  add(points: Point[], isPin: boolean) {
    const { sheet } = this.state;
    const [first] = points;
    if (!first) return;
    if (sheet.marks.length >= MOST_MARKS && (isPin || !joinsLastMark(sheet)))
      return this.#change({ fault: `${MOST_MARKS} marks is the most for one go.` });
    const id = ++MarkUp.#lastId;
    const next = isPin ? addPin(sheet, first, id) : addLine(sheet, points, id);
    this.#changeSheet(next, { fault: '', focus: { note: next.marks.at(-1)?.id ?? id } });
  }

  flip = () => this.#change({ view: this.state.view === 'old' ? 'now' : 'old', isFresh: false });

  again = async () => {
    const { stage, view, picture, oldAddress, turn } = this.state;
    const address = stage === 'done' && view === 'old' ? oldAddress : picture.address;
    this.#change({
      stage: 'mark',
      view: 'now',
      picture: { ...picture, address },
      oldAddress: address,
      sheet: emptySheet(address),
      turn: turn + 1,
      isFresh: false,
      fault: '',
    });
    const size = await loadPicture(address).catch(() => null);
    if (size && this.state.picture.address === address)
      this.#change({ picture: this.#sized(this.state.picture, size) });
  };

  #sized = (picture: Picture, { naturalWidth, naturalHeight }: HTMLImageElement): Picture => ({
    ...picture,
    width: naturalWidth || picture.width,
    height: naturalHeight || picture.height,
  });

  give = async () => {
    const { sheet, picture, isSending } = this.state;
    if (isSending) return;
    const missing = whatIsMissing(sheet);
    if (missing) return this.#change({ fault: missing.fault, focus: { note: missing.note } });
    this.#change({ isSending: true, fault: '' });
    try {
      await sendMarks({ agentId: this.#agentId, ...picture, sheet }, () => (this.#sentAt = Date.now()));
      this.#change({ isSending: false, stage: this.state.stage === 'mark' ? 'busy' : this.state.stage });
    } catch (problem) {
      this.#sentAt = 0;
      this.#change({ isSending: false, stage: 'mark', fault: wordsOf(problem) || NOT_SENT });
    }
  };

  #isWaiting = () => this.state.stage === 'busy' || (this.state.isSending && !!this.#sentAt);

  hear = (news: MarkUpNews) => {
    if (news.kind === 'pictures') return void this.#hearPictures(news.agentId, news.pictures);
    clearTimeout(this.#ending);
    if (news.agentId !== this.#agentId || !this.#isWaiting() || this.#isWorking()) return;
    this.#ending = setTimeout(() => {
      if (this.state.stage === 'busy' && !this.#isWorking()) this.#change({ stage: 'none' });
    }, REST_MS);
  };

  async #hearPictures(agentId: string, pictures: NewPicture[]) {
    if (!this.#isWaiting() || agentId !== this.#agentId) return;
    const made = pictures.findLast(({ at }) => at >= this.#sentAt);
    const loaded = made && (await loadPicture(made.address).catch(() => null));
    if (!loaded || !this.#isWaiting()) return;
    const { picture, turn } = this.state;
    this.#change({
      stage: 'done',
      view: 'now',
      picture: this.#sized({ ...picture, address: made.address, name: made.name }, loaded),
      oldAddress: picture.address,
      turn: turn + 1,
      isFresh: true,
    });
  }

  leave = () => clearTimeout(this.#ending);
}
