import { createElement } from 'react';
import { dialogStore, finishTyping } from '../state/dialog.ts';
import { menuStore } from '../state/menu.ts';
import { settingsStore } from '../state/settings.ts';
import { SettingsDialog } from '../settings/SettingsDialog.tsx';

export function openSettings(page = 'general') {
  menuStore.close();
  finishTyping();
  settingsStore.go(page);
  if (!dialogStore.isShowing('settings')) dialogStore.open('settings', createElement(SettingsDialog));
}
