import { db, save } from '../../lib/store.ts';
import * as Transcript from '../../lib/transcript.ts';
import { find } from './search.ts';
import { all } from './shelf.ts';
import type { ShelfItem } from './types.ts';

const LONGEST_QUESTION = 200;
const MOST_PINS = 500;

const pins = () => (db.settings.libraryPins ??= []);
const withoutWords = ({ words: _words, ...item }: ShelfItem) => item;

function pin({ id: item, on: isPinned }: { id?: unknown; on?: unknown }) {
  const id = String(item || '');
  if (!id) throw new Error('Nothing to pin.');
  const others = pins().filter(pinned => pinned !== id);
  db.settings.libraryPins = [...(isPinned ? [id] : []), ...others].slice(0, MOST_PINS);
  save();
  Transcript.emitStateChanged('', ['library']);
  return { pins: pins() };
}

export const OPS = {
  library: async ({ fresh }: { fresh?: unknown }) => ({
    items: (await all(!!fresh)).map(withoutWords),
    pins: pins(),
  }),
  'library-find': async ({ q: question }: { q?: unknown }) => ({
    ids: await find(String(question || '').slice(0, LONGEST_QUESTION)),
  }),
  'library-pin': pin,
};
