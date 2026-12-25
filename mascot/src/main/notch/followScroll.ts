import type { BrowserWindow } from 'electron';
import { askMac, macHelper } from '../native/index.ts';
import { tellStage } from './stages.ts';

const EVERY_MS = 33;

let following: NodeJS.Timeout | undefined;

interface Marked {
  stage: BrowserWindow;
  isCurrent: () => boolean;
}

function readScroll() {
  try {
    return askMac('scrolled');
  } catch {
    return null;
  }
}

function moveMarks(stage: BrowserWindow) {
  const scrolled = readScroll();
  if (!scrolled) return false;
  const { x, y, width, height } = stage.getBounds();
  const isHere = scrolled.x >= x && scrolled.x < x + width && scrolled.y >= y && scrolled.y < y + height;
  if (!isHere) return true;
  if (scrolled.rough) {
    tellStage(stage, 'marks', { clear: true });
    return false;
  }
  if (scrolled.dx || scrolled.dy) tellStage(stage, 'marks-shift', { dx: scrolled.dx, dy: scrolled.dy });
  return true;
}

export function followScroll(ms: number, { stage, isCurrent }: Marked) {
  clearInterval(following);
  if (!macHelper || !readScroll()) return;
  const until = Date.now() + ms;
  following = setInterval(() => {
    const isOver = Date.now() > until || stage.isDestroyed() || !isCurrent();
    if (isOver || !moveMarks(stage)) clearInterval(following);
  }, EVERY_MS);
}
