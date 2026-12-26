import { useEffect } from 'react';
import { isCommandPress } from '@/lib/commandKey.ts';
import { openFinder, toggleShortcuts } from '../actions/overlays.ts';
import { openPlace } from '../actions/places.ts';
import { openSettings } from '../actions/settings.ts';
import { dialogStore } from '../state/dialog.ts';
import { findStore } from '../state/find.ts';
import { menuStore } from '../state/menu.ts';
import { takeOverStore } from '../state/overlays.ts';
import { isChatOpen } from '../state/place.ts';
import { sidePanel } from '../state/sidePanel.ts';

function closeTopmost() {
  if (takeOverStore.state.isOpen) return;
  if (dialogStore.state.isOpen) dialogStore.close();
  else if (menuStore.state.isOpen) menuStore.close();
  else sidePanel.close();
}

const SHORTCUTS: Record<string, () => void> = {
  k: openFinder,
  n: () => openPlace('hire'),
  ',': () => openSettings(),
  '/': toggleShortcuts,
};

function press(event: KeyboardEvent) {
  if (event.key === 'Escape') return closeTopmost();
  if (!isCommandPress(event)) return;
  const isFind = event.key === 'f' && isChatOpen();
  const shortcut = isFind ? findStore.open : SHORTCUTS[event.key];
  if (!shortcut) return;
  event.preventDefault();
  shortcut();
}

export function useWindowKeys() {
  useEffect(() => {
    addEventListener('keydown', press);
    return () => removeEventListener('keydown', press);
  }, []);
}
