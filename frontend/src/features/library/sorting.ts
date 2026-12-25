import type { LibraryItem } from '@shared/library.ts';
import type { PicturedBot } from '@/components/BotFace.tsx';

export type FolderWay = 'feel' | 'topic' | 'person' | 'dir' | '';
export type KindChoice = LibraryItem['kind'] | 'all' | 'pinned';

export interface Folder {
  name: string;
  items: LibraryItem[];
}

export const KINDS: [KindChoice, string][] = [
  ['all', 'All'],
  ['pinned', 'Pinned'],
  ['doc', 'Documents'],
  ['picture', 'Pictures'],
  ['table', 'Tables'],
  ['page', 'Pages'],
  ['video', 'Videos'],
];
export const WAYS: [FolderWay, string][] = [
  ['feel', 'Feeling'],
  ['topic', 'Topic'],
  ['person', 'Person'],
  ['dir', 'Folder'],
  ['', 'No folders'],
];

const SMALLEST_FOLDER = { feel: 1, topic: 1, person: 3, dir: 2 };
const LEFT_OVER = {
  feel: 'Not sorted yet',
  topic: 'Not sorted yet',
  person: 'Everyone else',
  dir: 'Other folders',
};
const LAST_FOLDERS = ['Something else', 'Fits anything', 'Not sorted yet', 'Everyone else', 'Other folders'];
const MANY_ITEMS = 40;

const nameIn = (item: LibraryItem, way: Exclude<FolderWay, ''>) =>
  way === 'dir' ? item.dir || 'Pages' : (item.g?.[way] ?? '');

export function folderNames(items: LibraryItem[], way: FolderWay) {
  if (!way) return () => '';
  const sizes = new Map<string, number>();
  for (const item of items) {
    const name = nameIn(item, way);
    if (name && !item.aside) sizes.set(name, (sizes.get(name) ?? 0) + 1);
  }
  return (item: LibraryItem) => {
    const name = nameIn(item, way);
    return name && (sizes.get(name) ?? 0) >= SMALLEST_FOLDER[way] ? name : LEFT_OVER[way];
  };
}

export function isUseful(items: LibraryItem[], way: FolderWay) {
  if (!way) return true;
  const folderOf = folderNames(items, way);
  const kept = items.filter(item => !item.aside && nameIn(item, way) && folderOf(item) === nameIn(item, way));
  return new Set(kept.map(folderOf)).size > 1;
}

export function usualWay(items: LibraryItem[]): FolderWay {
  if (items.length <= MANY_ITEMS) return '';
  return WAYS.find(([way]) => way && isUseful(items, way))?.[0] ?? '';
}

export function inFolders(items: LibraryItem[], folderOf: (item: LibraryItem) => string): Folder[] {
  const folders = new Map<string, LibraryItem[]>();
  for (const item of items) {
    const name = folderOf(item);
    folders.set(name, [...(folders.get(name) ?? []), item]);
  }
  return [...folders]
    .map(([name, inside]) => ({ name, items: inside }))
    .sort(
      (a, b) =>
        LAST_FOLDERS.indexOf(a.name) - LAST_FOLDERS.indexOf(b.name) || b.items.length - a.items.length,
    );
}

const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export function isNamed(item: LibraryItem, words: string, bots: PicturedBot[]) {
  const bot = bots.find(one => one.id === item.bot)?.name ?? '';
  const text = plain(`${item.title} ${item.name} ${item.from} ${bot}`);
  return plain(words)
    .split(/\s+/)
    .every(word => text.includes(word));
}

export const isKind = (item: LibraryItem, kind: KindChoice, pins: string[]) =>
  kind === 'all' || (kind === 'pinned' ? pins.includes(item.id) : item.kind === kind);

export function pinnedFirst(items: LibraryItem[], pins: string[]) {
  const placeOf = (item: LibraryItem) => (pins.includes(item.id) ? pins.indexOf(item.id) : pins.length);
  return items.toSorted((a, b) => placeOf(a) - placeOf(b));
}
