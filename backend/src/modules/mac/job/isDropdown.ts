import type { Screen, ScreenItem } from '../types.ts';

export function isDropdown({ items = [] }: Pick<Screen, 'items'>, item: ScreenItem) {
  if (item.role !== 'PopUpButton' || !item.value) return false;
  const shown = items[items.indexOf(item) + 1];
  return shown?.role === 'MenuItem' && !shown.label && shown.value === item.value;
}
