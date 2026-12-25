import { ipcMain } from 'electron';
import type { Rectangle } from 'electron';
import { z } from 'zod';
import { notchWindow } from './notchWindow.ts';

const panelSchema = z.object({ x: z.number(), y: z.number(), width: z.number(), height: z.number() });

let isHeld = false;
let wantsMouse = false;
let panel: Rectangle | null = null;

const takeMouse = (takes: boolean) => notchWindow()?.setIgnoreMouseEvents(!takes, { forward: true });

export function holdNotch(on: boolean) {
  isHeld = on;
  takeMouse(on || wantsMouse);
}

export function panelRect(): Rectangle | null {
  const window = notchWindow();
  if (!panel || !window) return null;
  const { x, y } = window.getBounds();
  return { x: x + panel.x, y: y + panel.y, width: panel.width, height: panel.height };
}

export function listenForMouse() {
  ipcMain.on('interactive', (_event, isInteractive) => {
    wantsMouse = !!isInteractive;
    if (!isHeld) takeMouse(wantsMouse);
  });
  ipcMain.on('panel', (_event, given) => {
    panel = panelSchema.nullable().catch(null).parse(given);
  });
}
