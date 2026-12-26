import { isMac } from '@/lib/commandKey.ts';

export type HowPressed = 'hold' | 'twice';

export interface Shortcut {
  does: string;
  keys: string;
  how?: HowPressed;
}
export interface ShortcutPart {
  title: string;
  shortcuts: Shortcut[];
}

const EVERYWHERE_ON_MAC: Shortcut[] = [
  { does: 'Dictate', keys: '⌥', how: 'hold' },
  { does: 'Talk to Brok', keys: '⌃ space' },
  { does: 'Type to Brok', keys: '⌃ ⇧ space' },
  { does: 'Rewrite selected words', keys: '⌃ ⌥', how: 'hold' },
  { does: 'Translate the chat in front', keys: '⌃ ⌘ T' },
  { does: 'Open Brok', keys: '⌃ ⌘ O' },
  { does: 'Stop Brok using your Mac', keys: 'esc', how: 'twice' },
];
const EVERYWHERE_ELSE: Shortcut[] = [{ does: 'Open Brok', keys: 'Ctrl Alt B' }];

const IN_THE_WINDOW = [
  { does: 'Find anything', key: 'K' },
  { does: 'Find in this chat', key: 'F' },
  { does: 'New Bot', key: 'N' },
  { does: 'Settings', key: ',' },
  { does: 'Shortcuts', key: '/' },
];

const sendingKeys = (command: string, shift: string, needsCommand: boolean): Shortcut[] => [
  { does: 'Send', keys: needsCommand ? `${command} ↵` : '↵' },
  { does: 'New line', keys: needsCommand ? '↵' : `${shift} ↵` },
];

export function shortcutParts({ sendsWithCommand }: { sendsWithCommand: boolean }): ShortcutPart[] {
  const command = isMac() ? '⌘' : 'Ctrl';
  const shift = isMac() ? '⇧' : 'Shift';
  return [
    {
      title: isMac() ? 'Anywhere on your Mac' : 'Anywhere on your computer',
      shortcuts: isMac() ? EVERYWHERE_ON_MAC : EVERYWHERE_ELSE,
    },
    {
      title: 'In this window',
      shortcuts: [
        ...IN_THE_WINDOW.map(({ does, key }) => ({ does, keys: `${command} ${key}` })),
        { does: 'Close what is open', keys: 'esc' },
      ],
    },
    {
      title: 'While you write',
      shortcuts: [
        ...sendingKeys(command, shift, sendsWithCommand),
        { does: 'Emoji', keys: ':' },
        { does: 'Long text as a file', keys: `${command} V` },
      ],
    },
  ];
}

export const capsOf = ({ keys }: Shortcut) => keys.split(' ');

export function findShortcuts(parts: ShortcutPart[], typed: string) {
  const words = typed.trim().toLowerCase();
  return parts
    .map(part => ({
      ...part,
      shortcuts: part.shortcuts.filter(({ does }) => does.toLowerCase().includes(words)),
    }))
    .filter(({ shortcuts }) => shortcuts.length > 0);
}

type Modifier = 'ctrlKey' | 'altKey' | 'shiftKey' | 'metaKey';
export type KeyPress = Pick<KeyboardEvent, Modifier | 'key'>;

const ON_MAC: [Modifier, string][] = [
  ['ctrlKey', '⌃'],
  ['altKey', '⌥'],
  ['shiftKey', '⇧'],
  ['metaKey', '⌘'],
];
const ELSEWHERE: [Modifier, string][] = [
  ['ctrlKey', 'Ctrl'],
  ['altKey', 'Alt'],
  ['shiftKey', 'Shift'],
];
const NAMES: Record<string, string> = { Escape: 'esc', Enter: '↵', ' ': 'space' };
const MODIFIERS = new Set(['Control', 'Alt', 'Shift', 'Meta', 'AltGraph']);

export const isModifier = ({ key }: KeyPress) => MODIFIERS.has(key);

export const heldKeys = (press: Pick<KeyPress, Modifier>) =>
  (isMac() ? ON_MAC : ELSEWHERE).filter(([modifier]) => press[modifier]).map(([, name]) => name);

export function shortcutIn(press: KeyPress, known: string[]) {
  const name = NAMES[press.key] ?? press.key.toUpperCase();
  const held = heldKeys(press);
  const withoutShift = held.filter(key => key !== '⇧' && key !== 'Shift');
  const isLetter = /^[A-Z]$/.test(name);
  const written = [[...held, name], ...(isLetter ? [] : [[...withoutShift, name]])];
  return written.map(keys => keys.join(' ')).find(keys => known.includes(keys)) ?? '';
}
