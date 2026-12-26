import { app } from 'electron';
import type { MenuItemOptions } from 'electron';
import { letSleep, lookAtWork } from '../awake/index.ts';
import { openBar } from '../bar/index.ts';
import { languageChoices, openDictionary, pickLanguage } from '../dictation/index.ts';
import { openDiskSettings, openScreenSettings } from '../lib/openSettings.ts';
import { tellNotch } from '../notch/notchWindow.ts';
import { tellSounds } from '../notch/sounds.ts';
import { askForAccessibility } from '../permissions/accessibility.ts';
import { isOn, prefs, savePrefs, setSwitch } from '../prefs/index.ts';
import type { StyleKind, Switch } from '../prefs/index.ts';
import { hideTopBar } from '../topbar/index.ts';
import { setTranslate } from '../translate/index.ts';
import { translation } from '../translate/state.ts';
import { openMain } from '../window/index.ts';

const STYLES = ['formal', 'casual', 'very casual'];
const LINE: MenuItemOptions = { type: 'separator' };

const withCapital = (words: string) => words.charAt(0).toUpperCase() + words.slice(1);

const switchItem = (name: Switch, label: string, changed?: (on: boolean) => void): MenuItemOptions => ({
  label,
  type: 'checkbox',
  checked: isOn(name),
  click({ checked }) {
    setSwitch(name, checked);
    changed?.(checked);
  },
});

const styleItem = (kind: StyleKind, label: string): MenuItemOptions => ({
  label,
  submenu: STYLES.map(style => ({
    label: withCapital(style),
    type: 'radio',
    checked: prefs.styles[kind] === style,
    click() {
      prefs.styles[kind] = style;
      savePrefs();
    },
  })),
});

const languageItem = (): MenuItemOptions => ({
  label: 'Dictate in',
  submenu: languageChoices().map(({ name, isChosen }) => ({
    label: name,
    type: 'radio',
    checked: isChosen,
    click: () => pickLanguage(name),
  })),
});

const talkItems = (): MenuItemOptions[] => [
  { label: 'Talk to Brok  (click the notch, or Control Space)', click: () => tellNotch('talk') },
  { label: 'Type to Brok  (Control Shift Space)', click: () => openBar() },
  { label: 'Dictate  (hold ⌥)', enabled: false },
  { label: 'Command mode  (hold ⌃⌥)', enabled: false },
  {
    label: 'Translate the chat in front  (⌃⌘T)',
    type: 'checkbox',
    checked: translation.isOn,
    click: ({ checked }) => setTranslate(checked),
  },
];

const switchItems = (): MenuItemOptions[] => [
  switchItem('polish', 'Polish dictation with AI'),
  switchItem('rightClick', 'Right click anywhere with ⌘'),
  switchItem('dropOnNotch', 'Drop things on the notch'),
  switchItem('dayTracking', 'Track my day'),
  switchItem('stayAwake', 'Stay awake while Bots work', on => {
    if (on) lookAtWork();
    else letSleep();
  }),
  switchItem('topBar', 'Status of menu bar icons', on => {
    if (!on) hideTopBar();
  }),
  switchItem('sounds', 'Sounds', tellSounds),
];

const writingItem = (): MenuItemOptions => ({
  label: 'Writing style',
  submenu: [
    styleItem('messages', 'Messages and chat'),
    styleItem('email', 'Email'),
    styleItem('other', 'Everything else'),
  ],
});

const permissionItems = (): MenuItemOptions[] => [
  { label: 'Set up dictation (Accessibility)…', click: askForAccessibility },
  { label: 'Let Brok see your screen…', click: openScreenSettings },
  { label: 'Let Brok read your messages…', click: openDiskSettings },
];

export const trayItems = (): MenuItemOptions[] => [
  { label: 'Open Brok', accelerator: 'Control+Command+O', click: () => openMain() },
  LINE,
  ...talkItems(),
  ...switchItems(),
  languageItem(),
  writingItem(),
  { label: 'Edit words and snippets…', click: openDictionary },
  LINE,
  ...permissionItems(),
  LINE,
  { label: 'Quit Brok mascot', click: () => app.quit() },
];
