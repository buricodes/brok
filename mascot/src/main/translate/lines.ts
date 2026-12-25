import type { Frame, TextLine } from '../native/types.ts';
import type { Conversation, FoundLine } from './state.ts';

const FOREIGN =
  /[\u3040-\u30ff\u3400-\u9fff\uf900-\ufaff\uac00-\ud7af\u0400-\u04ff\u0600-\u06ff\u0590-\u05ff\u0e00-\u0e7f\u0900-\u097f]/;
const WIDE_WINDOW = 900;
const LIST_SHARE = 0.3;
const TITLE_HEIGHT = 40;
const FIRST_LINES = 4;
const LINES_AT_ONCE = 8;

let lastId = 0;

export const isForeign = ({ text }: TextLine) => FOREIGN.test(text);
const chatStart = (window: Frame) => (window.w > WIDE_WINDOW ? window.x + window.w * LIST_SHARE : window.x);
export const isInChat = (window: Frame) => (line: TextLine) => line.x >= chatStart(window);

export const linesInside = (window: Frame, lines: TextLine[]) =>
  lines.filter(
    line =>
      line.y + line.h > window.y + TITLE_HEIGHT &&
      line.y < window.y + window.h &&
      isInChat(window)(line) &&
      line.x < window.x + window.w &&
      line.x + line.w > window.x,
  );

function sideOf(window: Frame, line: TextLine) {
  const right = window.x + window.w - (line.x + line.w);
  return right < window.w * 0.12 && line.x > window.x + window.w * 0.4 ? 'you' : 'them';
}

function newLines(window: Frame, lines: TextLine[], conversation: Conversation) {
  const found = new Map<string, FoundLine>();
  for (const line of lines.filter(isForeign).sort((a, b) => a.y - b.y)) {
    const text = line.text.trim();
    if (conversation.isSeen(text) || found.has(text)) continue;
    found.set(text, { id: `t${++lastId}`, text, side: sideOf(window, line) });
  }
  return [...found.values()];
}

export function takeLines(window: Frame, lines: TextLine[], conversation: Conversation) {
  const found = newLines(window, lines, conversation);
  const isFirstLook = conversation.isFirstLook;
  conversation.isFirstLook = false;
  if (!isFirstLook) return found.slice(-LINES_AT_ONCE);
  conversation.skip(found.slice(0, -FIRST_LINES));
  return found.slice(-FIRST_LINES);
}
