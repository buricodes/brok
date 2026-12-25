import { useState } from 'react';
import type { Library } from '@shared/library.ts';
import type { PicturedBot } from '@/components/BotFace.tsx';
import {
  folderNames,
  inFolders,
  isKind,
  isNamed,
  isUseful,
  pinnedFirst,
  usualWay,
  WAYS,
  type FolderWay,
  type KindChoice,
} from './sorting.ts';
import { useFoundInside } from './useLibrary.ts';

const SAVED_WAY = 'brok.libBy';

interface Place {
  folder: string;
  isSetAside: boolean;
}
const EVERYWHERE: Place = { folder: '', isSetAside: false };

const savedWay = () => localStorage.getItem(SAVED_WAY) as FolderWay | null;

export function useLibraryView({ items, pins }: Library, bots: PicturedBot[]) {
  const [typed, setTyped] = useState('');
  const [kind, setKind] = useState<KindChoice>('all');
  const [chosenWay, setChosenWay] = useState(savedWay);
  const [{ folder, isSetAside }, setPlace] = useState(EVERYWHERE);
  const words = typed.trim();
  const foundInside = useFoundInside(words);

  const wished = chosenWay ?? usualWay(items);
  const way = isUseful(items, wished) ? wished : '';
  const folderOf = folderNames(items, way);
  const found = words
    ? items.filter(item => isNamed(item, words, bots) || foundInside?.includes(item.id))
    : items;
  const hits = found.filter(item => !!item.aside === isSetAside);
  const shown = pinnedFirst(
    hits.filter(item => isKind(item, kind, pins) && (!folder || folderOf(item) === folder)),
    pins,
  );
  const isInFolders = !!way && !folder && !words && !isSetAside && kind !== 'pinned';

  function chooseWay(next: FolderWay) {
    localStorage.setItem(SAVED_WAY, next);
    setChosenWay(next);
  }
  function showEverything() {
    setTyped('');
    setKind('all');
    setPlace(EVERYWHERE);
  }

  return {
    typed,
    words,
    kind,
    way,
    folder,
    isSetAside,
    shown,
    folders: isInFolders ? inFolders(shown, folderOf) : null,
    setAsideCount: isSetAside || folder ? 0 : found.filter(item => item.aside).length,
    ways: WAYS.filter(([one]) => isUseful(items, one)),
    countKind: (one: KindChoice) => hits.filter(item => isKind(item, one, pins)).length,
    setTyped,
    setKind,
    chooseWay,
    showEverything,
    openFolder: (name: string) => setPlace({ folder: name, isSetAside: false }),
    openSetAside: () => setPlace({ folder, isSetAside: true }),
    leaveFolder: () => setPlace(EVERYWHERE),
  };
}

export type LibraryView = ReturnType<typeof useLibraryView>;
