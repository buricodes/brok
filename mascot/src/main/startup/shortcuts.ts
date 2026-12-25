import { globalShortcut } from 'electron';
import { openBar } from '../bar/index.ts';
import { tellNotch } from '../notch/index.ts';
import { toggleTranslate } from '../translate/index.ts';
import { openMain } from '../window/index.ts';

function register(keys: string, run: () => void) {
  try {
    return globalShortcut.register(keys, run);
  } catch {
    return true;
  }
}

export function registerShortcuts() {
  const talk = () => tellNotch('talk');
  register('Control+Command+O', () => openMain());
  register('Control+Command+T', toggleTranslate);
  if (!register('Control+Space', talk)) register('Control+Option+Space', talk);
  register('Control+Shift+Space', () => openBar());
}
