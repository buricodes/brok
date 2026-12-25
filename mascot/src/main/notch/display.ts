import { screen } from 'electron';
import type { Rectangle } from 'electron';
import { isMac } from '../lib/platform.ts';

const LINUX_SIZE = { width: 470, height: 150 };

export const notchDisplay = () =>
  (isMac && screen.getAllDisplays().find(display => display.internal)) || screen.getPrimaryDisplay();

export function notchBounds(): Rectangle {
  const { bounds, workArea } = notchDisplay();
  if (isMac) return { x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height };
  const x = Math.round(workArea.x + (workArea.width - LINUX_SIZE.width) / 2);
  return { x, y: workArea.y, ...LINUX_SIZE };
}
