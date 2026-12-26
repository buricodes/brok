import type { Point } from '@/components/contextMenu/place.ts';
import { inboxMenu } from '../state/inboxMenu.ts';
import { team } from '../state/team.ts';
import { groupMenu } from './arrangingMenu.ts';
import { botMenu } from './botMenu.ts';
import type { Menu } from './entries.tsx';
import { libraryMenu, pageMenu } from './madeMenus.ts';
import { meetingMenu } from './meetingMenus.ts';
import { routineMenu, taskMenu, watchMenu } from './workMenus.ts';

function listedBotMenu({ dataset: { agent = '' } }: HTMLElement, point: Point) {
  const bot = team.find(agent);
  return bot ? botMenu(bot, point) : null;
}

const ROWS: Record<string, (row: HTMLElement, point: Point) => Menu | null> = {
  '[data-routine-row]': routineMenu,
  '[data-watch-row]': watchMenu,
  '[data-meeting], [data-promise]': meetingMenu,
  '[data-page-tile]': pageMenu,
  '[data-task]': taskMenu,
  '[data-library-tile]': libraryMenu,
  '[data-inbox]': inboxMenu.of,
  '#list [data-agent]': listedBotMenu,
  '#list [data-group]': groupMenu,
};

export const ROW_SELECTOR = Object.keys(ROWS).join(', ');

export function rowMenu(target: Element, point: Point) {
  for (const [selector, menuOf] of Object.entries(ROWS)) {
    const row = target.closest<HTMLElement>(selector);
    if (row) return menuOf(row, point);
  }
  return null;
}
