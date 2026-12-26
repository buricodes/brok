import {
  addedFolderSchema,
  spotSchema,
  uploadedSchema,
  uploadPlaceSchema,
  type Spot,
} from '@shared/composer.ts';
import { callBrok, putFileWithProgress } from '@/lib/api.ts';
import { countWords, mediaKindOf } from '@/lib/files.ts';
import { wordsOf } from '@/lib/saving.ts';
import type { Mention } from '../mentions/mentions.ts';
import {
  isFile,
  isMention,
  type ComposerTools,
  type FileThing,
  type QuoteThing,
  type Thing,
} from '../composer.ts';

const MOST_QUOTES = 6;
const LONGEST_QUOTE = 600;
const START_WORDS = 8;
const LONGEST_START = 60;

type ThingTools = Pick<ComposerTools, 'shelf' | 'onNote' | 'openedBot'> & {
  onAdded: () => void;
};
interface Upload {
  agentId: string;
  name: string;
  file: File;
}
interface AddedWhere {
  botId?: string;
  place?: number;
}
type WithoutId = Omit<FileThing, 'id'> | Omit<QuoteThing, 'id'> | { spot: Spot } | { mention: Mention };

const isQuote = (thing: Thing): thing is QuoteThing => 'quote' in thing;

function shortened(words: string, longest: number) {
  const flat = words.replace(/\s+/g, ' ').trim();
  return flat.length > longest ? `${flat.slice(0, longest - 3).trimEnd()}…` : flat;
}

export class Things {
  #tools: ThingTools;
  #uploads = new Map<number, AbortController>();

  constructor(tools: ThingTools) {
    this.#tools = tools;
  }

  get shown() {
    return this.#tools.shelf.of(this.#tools.openedBot());
  }

  show(things: Thing[]) {
    this.#tools.shelf.put(this.#tools.openedBot(), things);
  }

  clear() {
    this.show([]);
  }

  giveBack(botId: string, things: Thing[]) {
    const { shelf } = this.#tools;
    const returned = things.map(thing => (isFile(thing) ? { ...thing, isNew: false } : thing));
    shelf.put(botId, [...returned, ...shelf.of(botId)]);
  }

  forget(things: Thing[]) {
    for (const thing of things) if (isFile(thing) && thing.thumb) URL.revokeObjectURL(thing.thumb);
  }

  remove(id: number) {
    const removed = this.shown.filter(thing => thing.id === id);
    if (!removed.length) return;
    this.show(this.shown.filter(thing => thing.id !== id));
    this.#uploads.get(id)?.abort();
    this.forget(removed);
    this.#tools.onAdded();
  }

  move(id: number, step: number) {
    const target = this.#files().at(this.#placeOf(id) + step);
    if (this.#placeOf(id) + step >= 0 && target) this.moveTo(id, target.id);
  }

  moveTo(id: number, targetId: number) {
    const [from, to] = [id, targetId].map(each => this.shown.findIndex(thing => thing.id === each));
    const moved = this.shown[from ?? -1];
    if (!moved || to === undefined || to < 0 || from === to) return;
    this.show(this.shown.filter(thing => thing !== moved).toSpliced(to, 0, moved));
  }

  #files = () => this.shown.filter(isFile);
  #placeOf = (id: number) => this.#files().findIndex(file => file.id === id);

  markBroken = (id: number) => this.#tools.shelf.change(id, { broken: true });

  async addFiles(files: File[], pasted?: Partial<FileThing>) {
    const { shelf, openedBot } = this.#tools;
    const agentId = openedBot();
    const added = files.map(file => {
      const about = { name: file.name || 'pasted.png', size: file.size, ...pasted };
      const thumb = mediaKindOf(about) ? URL.createObjectURL(file) : undefined;
      return { file, name: about.name, id: this.#add({ ...about, thumb }) };
    });
    this.#tools.onAdded();
    for (const { file, name, id } of added)
      if (shelf.find(id)) await this.#upload(id, { agentId, name, file });
  }

  addPaste(text: string) {
    const earlier = this.shown.filter(thing => isFile(thing) && thing.pasted).length;
    const name = `Pasted text${earlier ? ` ${earlier + 1}` : ''}.txt`;
    return this.addFiles([new File([text], name, { type: 'text/plain' })], {
      name,
      pasted: text,
      isNew: true,
      words: countWords(text),
      start: text.trim().split(/\s+/).slice(0, START_WORDS).join(' ').slice(0, LONGEST_START),
    });
  }

  async addFolders(paths: string[]) {
    const { shelf, openedBot } = this.#tools;
    const botId = openedBot();
    for (const path of paths) {
      if (shelf.of(botId).some(thing => isFile(thing) && thing.path === path)) continue;
      try {
        this.#add(await callBrok('folder', { path }, addedFolderSchema), { botId });
      } catch (problem) {
        this.#tools.onNote(wordsOf(problem));
      }
    }
    this.#tools.onAdded();
  }

  addQuote(who: string, words: string, longest = LONGEST_QUOTE) {
    const text = shortened(words, longest);
    if (!text) return false;
    const quotes = this.shown.filter(isQuote);
    if (!quotes.some(({ quote }) => quote.text === text)) {
      if (quotes.length >= MOST_QUOTES) {
        this.#tools.onNote(`${MOST_QUOTES} quotes is the most for one message`);
        return false;
      }
      this.#add({ quote: { who, text } }, { place: this.shown.findLastIndex(isQuote) + 1 });
    }
    this.#tools.onAdded();
    return true;
  }

  addMention = (mention: Mention) => {
    const isThere = this.shown.some(thing => isMention(thing) && thing.mention.id === mention.id);
    if (!isThere) this.#add({ mention });
  };

  removeLastMention() {
    const last = this.shown.findLast(isMention);
    if (last) this.remove(last.id);
    return !!last;
  }

  async pointAt() {
    const botId = this.#tools.openedBot();
    try {
      const { cancelled, app, role, label, icon } = await callBrok('point', {}, spotSchema);
      if (cancelled) return;
      this.#add({ spot: { app, role, label, icon } }, { botId });
      this.#tools.onAdded();
    } catch (problem) {
      this.#tools.onNote(wordsOf(problem));
    }
  }

  #add(thing: WithoutId, { botId = this.#tools.openedBot(), place }: AddedWhere = {}) {
    const { shelf } = this.#tools;
    const id = shelf.nextId();
    const kept = shelf.of(botId);
    shelf.put(botId, kept.toSpliced(place ?? kept.length, 0, { ...thing, id }));
    return id;
  }

  async #upload(id: number, { agentId, name, file }: Upload) {
    const { shelf } = this.#tools;
    const upload = new AbortController();
    this.#uploads.set(id, upload);
    try {
      const begun = { agentId, name, size: file.size };
      const { token, url } = await callBrok('upload-begin', begun, uploadPlaceSchema);
      await putFileWithProgress(url, file, {
        signal: upload.signal,
        onProgress: done => shelf.change(id, { done }),
      });
      const { path } = await callBrok('upload-done', { token }, uploadedSchema);
      shelf.change(id, { path });
    } catch {
      this.#giveUp(id, name);
    } finally {
      this.#uploads.delete(id);
    }
  }

  #giveUp(id: number, name: string) {
    const { shelf, onNote } = this.#tools;
    const failed = shelf.find(id);
    if (!failed) return;
    shelf.drop(id);
    this.forget([failed]);
    onNote(`Could not add ${name}. Try it again.`);
  }
}
