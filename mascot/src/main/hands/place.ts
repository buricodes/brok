import { wait } from '../lib/wait.ts';
import type { MacApp } from '../native/types.ts';
import { displayFor, freeDisplay } from './freeScreen.ts';
import { OFF_LIMITS } from './limits.ts';
import type { Placing, Quitting } from './schema.ts';
import type { Result, Tools } from './types.ts';

const WINDOW_TRIES = 30;
const TRY_EVERY_MS = 100;
const WHY: Record<string, string> = {
  none: 'has no window to move',
  full: 'fills its screen in full screen mode, so it cannot be moved. Leave full screen first',
  stuck: 'did not let its window be moved',
};

function findApp({ askNow, job }: Tools, name: string) {
  if (!name) return job.currentApp();
  const wanted = name.trim().toLowerCase();
  const apps = askNow('running');
  return (
    apps.find(app => app.name.toLowerCase() === wanted) ||
    apps.find(app => app.name.toLowerCase().includes(wanted)) ||
    null
  );
}

async function moveTo({ ask, askNow }: Tools, app: MacApp, name: Placing['screen'], fill = false): Result {
  const display = displayFor(askNow, name);
  if (!display) return { error: 'There is no such screen connected.' };
  const { x, y, width, height } = display.workArea;
  const moved = await ask('place', { pid: app.pid, x, y, w: width, h: height, fill });
  const why = moved.error && WHY[moved.error];
  return why ? { error: `${app.name} ${why}.` } : moved;
}

export const countWindows = async ({ ask }: Tools, app?: MacApp) =>
  app ? (await ask('windows', { pid: app.pid })).count || 0 : 0;

async function waitForWindow(tools: Tools, app: MacApp) {
  for (let tried = 0; tried < WINDOW_TRIES && !tools.job.interruption(); tried++) {
    if (await countWindows(tools, app)) return true;
    await wait(TRY_EVERY_MS);
  }
  return false;
}

export async function placeWindow(tools: Tools, { app: name, screen, fill }: Placing): Result {
  const app = findApp(tools, name);
  if (!app) return { error: `“${name}” is not open.` };
  if (OFF_LIMITS.has(app.bundleId)) return { error: 'That app holds passwords and is off limits.' };
  await waitForWindow(tools, app);
  const moved = await moveTo(tools, app, screen, fill);
  if (moved.error) return moved;
  tools.job.app = app;
  tools.job.lastClick = null;
  tools.job.wakeful.noteAgain(app);
  await tools.ownWindow.notePlaced(app);
  return { ok: true };
}

export async function quitApp(tools: Tools, { app: name }: Quitting): Result {
  const app = findApp(tools, name);
  if (!app) return { error: `“${name}” is not open.` };
  if (OFF_LIMITS.has(app.bundleId)) return { error: 'That app holds passwords and is off limits.' };
  if (tools.job.ownPid === app.pid) await tools.ownWindow.leave();
  const result = await tools.ask('quit', { pid: app.pid });
  if (!result.error && tools.job.app?.pid === app.pid) tools.job.app = null;
  return result;
}

export async function moveOutOfTheWay(tools: Tools, app: MacApp) {
  const { askNow, job } = tools;
  const name = job.start.screen || (freeDisplay(askNow) && 'free');
  if (!name) return;
  if (await waitForWindow(tools, app)) await moveTo(tools, app, name);
}
