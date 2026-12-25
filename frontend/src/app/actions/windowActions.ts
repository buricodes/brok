import type { WindowActions } from '@/lib/windowActions.ts';
import { menuStore } from '../state/menu.ts';
import { attempt, note } from '../state/note.ts';
import { reveal } from './files.ts';
import { lookCloser } from './pictures.tsx';
import { openPlace } from './places.ts';
import { makePost } from './posts.ts';
import { openSettings } from './settings.ts';

export const windowActions: WindowActions = {
  note,
  openPlace,
  openSettings,
  lookCloser,
  revealFile: (path, mustOpen) => void attempt(() => reveal(path, mustOpen)),
  makePost,
  toggleMenu: menuStore.toggle,
  closeMenu: menuStore.close,
};
