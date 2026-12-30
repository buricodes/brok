import crypto from 'node:crypto';
import type { Screen, ScreenItem } from '../types.ts';

const LONGEST_LIST = 22_000;
const EMPTY_CELLS_SHOWN = 40;

export function fenced(text: string) {
  const tag = 'screen_' + crypto.randomBytes(3).toString('hex');
  return `<${tag}>\n${text.replaceAll(tag, '')}\n</${tag}>`;
}

function describeItem(item: ScreenItem) {
  if (item.n === undefined) return item.label;
  const label = item.label ? ` "${item.label}"` : '';
  const value = item.value && item.value !== item.label ? ` = "${item.value}"` : '';
  const states = [
    !label && !value && 'no name',
    item.secure && 'password',
    item.off && 'off',
    item.focused && 'focused',
    item.selected && 'selected',
  ].filter(Boolean);
  const state = states.length ? ` (${states.join(', ')})` : '';
  return `[${item.n}] ${item.role.toLowerCase()}${label}${value}${state}`;
}
const isEmptyCell = ({ role, value, focused, selected }: ScreenItem) =>
  role === 'Cell' && !value && !focused && !selected;

function withoutSpareCells(items: ScreenItem[]) {
  let empty = 0;
  const shown = items.filter(item => !isEmptyCell(item) || ++empty <= EMPTY_CELLS_SHOWN);
  return { shown, left: items.length - shown.length };
}

function joinCells(items: ScreenItem[]) {
  let text = '';
  let rowAt = NaN;
  for (const item of items) {
    const line = describeItem(item);
    if (!line) continue;
    const isSameRow = item.role === 'Cell' && item.y === rowAt;
    rowAt = item.role === 'Cell' ? item.y : NaN;
    text += (text && (isSameRow ? '  ' : '\n')) + line;
  }
  return text;
}

function describeItems(items: ScreenItem[]) {
  const { shown, left } = withoutSpareCells(items);
  const more = left ? `\n(${left} more cells like these, press one by its name)` : '';
  return joinCells(shown) + more;
}

const describeWindow = (screen: Screen) =>
  [
    `App: ${screen.app}`,
    screen.title && `Window: ${screen.title}`,
    screen.place && screen.place !== 'the screen' && `On: ${screen.place}`,
    screen.menus?.length && `Menus: ${screen.menus.join(', ')}`,
    screen.running?.length && `Open apps: ${screen.running.join(', ')}`,
  ]
    .filter(Boolean)
    .join('\n');

function describeContent(items: ScreenItem[]) {
  const list = describeItems(items.filter(item => !item.place));
  if (list.length <= LONGEST_LIST) return list;
  return list.slice(0, LONGEST_LIST) + '\n(list cut here, scroll or use read for the rest)';
}

function describePlace(items: ScreenItem[], place: string, title: string) {
  const list = describeItems(items.filter(item => item.place === place));
  return list ? `\n\n${title}:\n${list}` : '';
}

export function describeScreen(screen: Screen) {
  if (screen.offLimits)
    return `${screen.app} is in front. It holds passwords, so it is off limits. Open another app to continue.`;
  if (screen.closed)
    return `${screen.closed} is not running any more: it closed or crashed. Nothing else on the user's Mac is yours to work in. If the job was to close it, finish. Otherwise open it again once, or finish and say that it closed.`;
  const items = screen.items || [];
  const content = describeContent(items) || '(nothing readable in this window, use look)';
  const hidden = screen.hidden ? `\n(${screen.hidden} more controls are out of view)` : '';
  const panel = describePlace(items, 'panel', 'Open panel from the menu bar');
  const menuBar = describePlace(items, 'menu bar', 'Menu bar icons');
  return `${describeWindow(screen)}\n\n${content}${hidden}${panel}${menuBar}`;
}
