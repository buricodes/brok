import { ThingShelf, type ComposerHandle } from '@/features/composer/index.ts';
import { isPreferred } from '@/lib/preferences.ts';
import { chatStore } from './chatStore.ts';

let handle: ComposerHandle | null = null;
let unsentWords = '';
const shelf = new ThingShelf();

export const messageBox = {
  shelf,
  ready(given: ComposerHandle) {
    handle = given;
    given.write(unsentWords);
    messageBox.applyPreferences();
  },
  leave(words: string) {
    unsentWords = words;
    handle = null;
  },
  words: () => handle?.words() ?? unsentWords,
  write(words: string) {
    if (handle) handle.write(words);
    else unsentWords = words;
  },
  focus: () => handle?.focus(),
  send: () => Promise.resolve(handle?.send()),
  sayNow(words: string) {
    messageBox.write(words);
    return messageBox.send();
  },
  startWriting(words: string) {
    messageBox.write(words);
    messageBox.focus();
  },
  applyPreferences: () => handle?.checkSpelling(isPreferred('spell', true)),
  stopDictating: () => {
    if (handle?.dictation.active()) handle.dictation.leave();
  },
  addFiles: (files: File[]) => handle?.addFiles(files),
  addFolders: (paths: string[]) => handle?.addFolders(paths),
  addQuote: (who: string, words: string, longest?: number) => handle?.addQuote(who, words, longest) ?? false,
  addFile(file: { path: string; name: string; size?: number }) {
    const { botId } = chatStore.state;
    shelf.put(botId, [...shelf.of(botId), { id: 0, ...file }]);
    handle?.focus();
  },
  pointAt: () => handle?.pointAt(),
};
