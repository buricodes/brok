import { plain, type ShortCommand } from '../../../../../shared/shortCommands.ts';
import type { Screen, ScreenItem } from '../../types.ts';

const CAN_BE_PRESSED = new Set(['Button', 'Link']);
const HAS_A_NAME = new Set([
  ...CAN_BE_PRESSED,
  'Tab',
  'CheckBox',
  'RadioButton',
  'MenuButton',
  'PopUpButton',
  'Switch',
]);
const NAMES: Partial<Record<ShortCommand, RegExp>> = {
  next: /^(?:(?:go to )?(?:the )?next(?: (?:page|slide|picture|photo|image))?|page forward)\W*$/i,
  previous:
    /^(?:(?:go to )?(?:the )?(?:previous|prev)(?: (?:page|slide|picture|photo|image))?|page back)\W*$/i,
  back: /^(?:go )?back$/i,
  forward: /^(?:go )?forward$/i,
};
const IN_TOOLBAR = new Set<ShortCommand>(['back', 'forward']);

export function findControl(command: ShortCommand, { items = [] }: Screen): ScreenItem | null {
  const name = NAMES[command];
  if (!name) return null;
  const found = items.filter(
    ({ n, role, label, off, place }) =>
      n !== undefined && !off && !place && CAN_BE_PRESSED.has(role) && name.test(label.trim()),
  );
  if (!IN_TOOLBAR.has(command)) return found.length === 1 ? found[0]! : null;
  return found.filter(({ role }) => role === 'Button').sort((one, other) => one.y - other.y)[0] ?? null;
}

export function findNamed(name: string, { items = [] }: Screen): ScreenItem | null {
  const found = items.filter(
    ({ n, role, label, off, place }) =>
      n !== undefined && !off && !place && HAS_A_NAME.has(role) && plain(label) === name,
  );
  return found.length === 1 ? found[0]! : null;
}
