import type { Point } from '@/components/contextMenu/place.ts';
import { openedBot } from '../actions/chat.ts';
import { chatStore } from '../state/chatStore.ts';
import { isChatOpen } from '../state/place.ts';
import { botMenu } from './botMenu.ts';
import { messageMenu, pickedWordsMenu, wholeChatMenu } from './chatMenus.ts';
import { fileMenu, pathUnder } from './fileMenu.ts';
import { libraryMenu } from './madeMenus.ts';
import { rowMenu } from './rowMenus.ts';
import { settingsMenu } from './settingsMenus.ts';
import { sideMenu } from './sideMenu.ts';
import { textBoxAt, textBoxMenu } from './textBoxMenu.ts';

const ROW_KEY = 'r:';

function pickedWordsAt(target: Element) {
  const selection = getSelection();
  const isPicked = target.closest('#rows') && selection?.containsNode(target, true);
  return isPicked ? selection?.toString().trim() : '';
}

function messageAt(target: Element) {
  const key = target.closest<HTMLElement>('[data-line]')?.dataset.line;
  if (!key?.startsWith(ROW_KEY) || !target.closest('[data-words]')) return null;
  const row = chatStore.row(key.slice(ROW_KEY.length));
  return row ? messageMenu(row) : null;
}

function thingMenu(target: Element, point: Point) {
  const tile = target.closest<HTMLElement>('[data-library-tile]');
  if (tile) return libraryMenu(tile);
  const path = pathUnder(target);
  if (path) return fileMenu(path, target);
  return rowMenu(target, point) ?? settingsMenu(target) ?? sideMenu(target);
}

export function menuFor(target: Element, point: Point) {
  const box = textBoxAt(target);
  if (box) return textBoxMenu(box);
  const thing = thingMenu(target, point);
  if (thing) return thing;
  const words = pickedWordsAt(target);
  if (words) return pickedWordsMenu(words);
  const bot = openedBot();
  if (bot && target.closest('#identBtn')) return botMenu(bot, point);
  if (!isChatOpen() || !target.closest('#chat')) return null;
  return messageAt(target) ?? wholeChatMenu();
}
