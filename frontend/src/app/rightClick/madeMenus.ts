import { libraryPinsSchema, type Library, type LibraryItem } from '@shared/library.ts';
import type { Pages } from '@shared/pages.ts';
import { callBrok } from '@/lib/api.ts';
import { reveal } from '../actions/files.ts';
import { foldAway, unfold } from '../actions/foldAway.ts';
import { openLibraryItem } from '../actions/library.ts';
import { openPageBeside, openPageLarge } from '../actions/places.ts';
import { queries, refresh } from '../queries.ts';
import { note } from '../state/note.ts';
import { team } from '../state/team.ts';
import { deletes, send, type Menu } from './entries.tsx';
import { giveToBot } from './fileMenu.ts';

const PAGES = ['pages'];
const LIBRARY = ['library'];

async function removePage(id: string, tile: HTMLElement) {
  await send('page-remove', { id });
  await foldAway(tile);
  note('Page deleted');
  await refresh('pages');
  unfold(tile);
}

export function pageMenu(tile: HTMLElement): Menu | null {
  const { list = [] } = queries.getQueryData<Pages>(PAGES) ?? {};
  const page = list.find(({ id }) => id === tile.dataset.pageTile);
  if (!page) return null;
  const { id, title, deck } = page;
  return {
    title,
    items: [
      { label: 'Open', icon: 'open', run: () => openPageLarge(id) },
      !deck && { label: 'Open beside the chat', icon: 'chat', run: () => openPageBeside(id) },
      deletes('Delete page', () => removePage(id, tile)),
    ],
  };
}

const changeLibrary = (change: (library: Library) => Library) =>
  queries.setQueryData<Library>(LIBRARY, library => library && change(library));

async function pin({ id }: LibraryItem, isOn: boolean) {
  const { pins } = await callBrok('library-pin', { id, on: isOn }, libraryPinsSchema);
  changeLibrary(library => ({ ...library, pins }));
}

const removeItem =
  (item: LibraryItem, tile: HTMLElement, action: string, input: object, said: string) => async () => {
    await send(action, input);
    await foldAway(tile);
    changeLibrary(library => ({ ...library, items: library.items.filter(({ id }) => id !== item.id) }));
    unfold(tile);
    note(said);
  };

export function libraryMenu(tile: HTMLElement): Menu | null {
  const library = queries.getQueryData<Library>(LIBRARY);
  const item = library?.items.find(({ id }) => id === tile.dataset.libraryTile);
  if (!library || !item) return null;
  const { title, file, page, name, size } = item;
  const isPinned = library.pins.includes(item.id);
  const isFileOnly = !!file && !page;
  return {
    title,
    items: [
      { label: 'Open', icon: 'open', run: () => openLibraryItem(item) },
      { label: isPinned ? 'Unpin' : 'Pin to the top', icon: 'pin', run: () => pin(item, !isPinned) },
      !!file && { label: 'Show in Finder', icon: 'folder', run: () => reveal(file, false) },
      !!file && giveToBot({ path: file, name, size }, team.bots),
      !!page && deletes('Delete page', removeItem(item, tile, 'page-remove', { id: page }, 'Page deleted')),
      isFileOnly &&
        deletes('Move to Trash', removeItem(item, tile, 'trash', { path: file }, `${title} is in the Trash`)),
    ],
  };
}
