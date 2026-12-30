import { BrowserWindow, ipcMain, screen } from 'electron';
import type { Display } from 'electron';
import { isMac } from '../lib/platform.ts';
import { notchDisplay } from './display.ts';
import { notchWindow } from './notchWindow.ts';
import { createOverlay } from './overlayWindow.ts';

const stages = new Map<number, BrowserWindow>();
const whenLoaded = new WeakMap<BrowserWindow, Promise<void>>();

const offsetOn = ({ workArea, bounds }: Display) => workArea.y - bounds.y;

function createStage(display: Display) {
  const stage = createOverlay({
    bounds: display.bounds,
    page: 'stage',
    preload: 'stage',
    show: false,
  });
  const loaded = new Promise<void>(resolve => stage.webContents.once('did-finish-load', resolve));
  whenLoaded.set(stage, loaded);
  loaded.then(() => {
    if (stage.isDestroyed()) return;
    stage.webContents.send('top-offset', offsetOn(display));
    stage.showInactive();
  });
  stage.on('closed', () => {
    if (stages.get(display.id) === stage) stages.delete(display.id);
  });
  stages.set(display.id, stage);
  return stage;
}

export function stageFor(display: Display) {
  if (!isMac || display.id === notchDisplay().id) return notchWindow();
  const existing = stages.get(display.id);
  return existing && !existing.isDestroyed() ? existing : createStage(display);
}

export function syncStages() {
  for (const [id, stage] of stages) {
    const display = screen.getAllDisplays().find(each => each.id === id);
    if (!display || id === notchDisplay().id) {
      stage.destroy();
      stages.delete(id);
      continue;
    }
    stage.setBounds(display.bounds);
    stage.webContents.send('top-offset', offsetOn(display));
  }
}

export function tellStage(stage: BrowserWindow | null, channel: string, given: unknown) {
  if (!stage || stage.isDestroyed()) return;
  Promise.resolve(whenLoaded.get(stage)).then(() => {
    if (!stage.isDestroyed()) stage.webContents.send(channel, given);
  });
}

export const tellNotchLater = (channel: string, given: unknown) => tellStage(notchWindow(), channel, given);

let isGlowing = false;
let workingOn: BrowserWindow | null = null;
let glowsOn: BrowserWindow | null = null;

function moveGlow() {
  const next = isGlowing ? workingOn : null;
  if (next === glowsOn) return;
  tellStage(glowsOn, 'glow', false);
  tellStage(next, 'glow', true);
  glowsOn = next;
}

function setGlow(on: boolean) {
  isGlowing = on;
  moveGlow();
}

export function noteWorkingOn(stage: BrowserWindow | null) {
  workingOn = stage;
  moveGlow();
}

export function listenToStages() {
  ipcMain.on('stage-interactive', (event, isInteractive) => {
    const stage = BrowserWindow.fromWebContents(event.sender);
    if (stage && !stage.isDestroyed()) stage.setIgnoreMouseEvents(!isInteractive, { forward: true });
  });
  ipcMain.on('glow', (_event, on) => {
    if (!!on !== isGlowing) setGlow(!!on);
  });
}
