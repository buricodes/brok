import { Store } from '@/lib/Store.ts';
import type { ComposerHandle, ComposerTools } from './composer.ts';
import { Dictation } from './dictation/Dictation.ts';
import { EmojiSearch } from './emoji/EmojiSearch.ts';
import { MessageField } from './field/MessageField.ts';
import { MentionSearch } from './mentions/MentionSearch.ts';
import { Sending } from './sending/Sending.ts';
import { Things } from './things/Things.ts';

const DRAFT_PAUSE_MS = 600;
const LONGEST_TYPED_PASTE = 10_000;

export class Desk extends Store<{ hasWords: boolean }> {
  tools: ComposerTools;
  things: Things;
  dictation: Dictation;
  sending: Sending;
  emoji: EmojiSearch;
  mentions: MentionSearch;
  #field: MessageField | null = null;
  #draftTimer = 0;

  constructor(tools: ComposerTools) {
    super({ hasWords: false });
    this.tools = tools;
    const { field, look } = this;
    const { shelf, onNote, openedBot, onDraft } = tools;
    const onAdded = () => field().focus();
    this.things = new Things({ shelf, onNote, openedBot, onAdded });
    this.dictation = new Dictation({ onNote, onDraft, openedBot, field, onChange: look });
    const { things, dictation } = this;
    this.emoji = new EmojiSearch(field, this.typed);
    this.mentions = new MentionSearch({ field, onToken: things.addMention, onPicked: this.typed });
    this.sending = new Sending({ tools, things, dictation, field, onChange: look });
  }

  field = () => {
    if (!this.#field) throw new Error('The message box is not there yet');
    return this.#field;
  };

  open(box: HTMLTextAreaElement) {
    this.#field = new MessageField(box);
    this.tools.onReady(this.#handle());
    return () => {
      this.dictation.leave();
      this.tools.onLeave(box.value);
    };
  }

  look = () => {
    const hasWords = !!this.#field?.words.trim();
    if (!hasWords) for (const list of [this.emoji, this.mentions]) list.close();
    if (hasWords !== this.state.hasWords) this.set({ hasWords });
  };

  write = (words: string) => {
    this.field().words = words;
    this.look();
  };

  typed = () => {
    this.dictation.typed();
    this.look();
    this.emoji.look();
    this.mentions.look();
    clearTimeout(this.#draftTimer);
    this.#draftTimer = window.setTimeout(this.tools.onDraft, DRAFT_PAUSE_MS);
  };

  paste(event: { clipboardData: DataTransfer; preventDefault: () => void }) {
    const { clipboardData } = event;
    if (clipboardData.files.length && this.take(clipboardData)) return event.preventDefault();
    const text = clipboardData.getData('text/plain');
    if (text.length <= LONGEST_TYPED_PASTE || this.dictation.active()) return;
    event.preventDefault();
    void this.things.addPaste(text);
  }

  putPasteBack = (id: number) => {
    const paste = this.things.shown.find(thing => thing.id === id);
    if (!paste || !('pasted' in paste) || !paste.pasted) return;
    this.things.remove(id);
    this.field().insert(paste.pasted);
    this.look();
    this.tools.saveDraft();
  };

  take(transfer: DataTransfer) {
    const { onNote, pathOf } = this.tools;
    const files: File[] = [];
    const folders: File[] = [];
    for (const item of transfer.items) {
      const file = item.kind === 'file' && item.getAsFile();
      if (file) (item.webkitGetAsEntry()?.isDirectory ? folders : files).push(file);
    }
    if (files.length) void this.things.addFiles(files);
    if (!folders.length) return files.length > 0;
    if (pathOf) void this.things.addFolders(folders.map(pathOf).filter(Boolean));
    else onNote('Folders can only be added in the Brok app');
    return true;
  }

  #handle(): ComposerHandle {
    const { things } = this;
    return {
      look: this.look,
      words: () => this.field().words,
      write: this.write,
      focus: () => this.field().focusAtEnd(),
      checkSpelling: isOn => this.field().checkSpelling(isOn),
      send: this.sending.send,
      addFiles: files => things.addFiles(files),
      addFolders: paths => things.addFolders(paths),
      addPaste: text => things.addPaste(text),
      takeTransfer: transfer => this.take(transfer),
      removeThing: id => things.remove(id),
      pasteBack: this.putPasteBack,
      addQuote: (...quote) => things.addQuote(...quote),
      pointAt: () => things.pointAt(),
      dictation: this.dictation,
    };
  }
}
