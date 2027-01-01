import { execFile } from 'node:child_process';
import { wait } from '../lib/wait.ts';
import type { MacApp } from '../native/types.ts';
import { browserNamed, browserOf, canHaveOwnWindow, isWebPage } from './browsers.ts';
import { OFF_LIMITS } from './limits.ts';
import { OWN_WINDOW } from './ownWindow.ts';
import { countWindows, moveOutOfTheWay } from './place.ts';
import type { Opening } from './schema.ts';
import type { Result, Tools } from './types.ts';

const OPEN_MS = 15_000;
const TRIES = 30;
const TRY_EVERY_MS = 120;
const LINK_TRIES = 3;
const RUNS_FILES = /\b(terminal|iterm2?|ghostty|warp|wezterm|kitty|alacritty)\b/i;

const runOpen = (given: string[]) =>
  new Promise<{ ok: boolean; text: string }>(resolve =>
    execFile('/usr/bin/open', given, { timeout: OPEN_MS }, (error, output, problem) =>
      resolve({ ok: !error, text: String(problem || output || '').trim() }),
    ),
  );

const findOpener = (apps: MacApp[], bundleId: string, current: MacApp | null) =>
  apps.find(app => app.bundleId === bundleId && app.pid === current?.pid) ||
  apps.find(app => app.bundleId === bundleId);

function findNamed(apps: MacApp[], target: string, known: Set<number>) {
  const wanted = target.toLowerCase();
  return (
    apps.find(app => app.name.toLowerCase() === wanted) ||
    apps.find(app => app.name.toLowerCase().includes(wanted)) ||
    apps.find(app => !known.has(app.pid))
  );
}

const isFile = (target: string) => target.startsWith('/');

function chooseApp({ askNow, job }: Tools, target: string, wanted: string) {
  if (isFile(target) && wanted && !RUNS_FILES.test(wanted))
    return { bundleId: '', given: ['-a', wanted, target] };
  if (isWebPage(target)) {
    const browser = wanted ? browserNamed(wanted) : browserOf(job.app);
    if (browser) return { bundleId: browser.bundleId, given: ['-b', browser.bundleId, target] };
  }
  const url = isFile(target) ? `file://${encodeURI(target)}` : target;
  return { bundleId: askNow('handler', { url }).bundleId, given: [target] };
}

export async function openTarget(tools: Tools, { target, app: wanted }: Opening): Result {
  const { askNow, job, ownWindow } = tools;
  if (target.trim().toLowerCase() === OWN_WINDOW) return ownWindow.goBack();
  const isLink = /^[a-z][a-z0-9+.-]*:/i.test(target) || isFile(target);
  if (isWebPage(target) && wanted && !browserNamed(wanted))
    return { error: `“${wanted}” is not a browser Brok knows. Leave app out to use the current one.` };
  const before = askNow('running');
  const known = new Set(before.map(app => app.pid));
  const chosen = isLink ? chooseApp(tools, target, wanted) : { bundleId: '', given: ['-a', target] };
  const browser =
    isWebPage(target) &&
    canHaveOwnWindow(chosen.bundleId) &&
    findOpener(askNow('running'), chosen.bundleId, job.app);
  if (browser && (await ownWindow.open(browser, target))) return { ok: true };
  const name = isLink ? wanted : target;
  const findIt = (apps: MacApp[]) =>
    chosen.bundleId ? findOpener(apps, chosen.bundleId, job.app) : findNamed(apps, name, known);
  const running = isLink
    ? findIt(before)
    : before.find(app => app.name.toLowerCase() === target.toLowerCase());
  const keepsPlace = isLink && !isFile(target);
  const hadWindows = keepsPlace || (await countWindows(tools, running)) > 0;
  if (job.ownPid) await ownWindow.leave();
  const opened = await runOpen(['-g', ...chosen.given]);
  if (!opened.ok && running && !isLink) {
    job.app = running;
    return { ok: true };
  }
  if (!opened.ok) return { error: opened.text || `Could not open ${target}.` };
  for (let tried = 0; tried < TRIES; tried++) {
    await wait(TRY_EVERY_MS);
    const app = findIt(askNow('running'));
    if (app && (!isLink || tried > LINK_TRIES)) {
      job.app = app;
      if (!hadWindows && !OFF_LIMITS.has(app.bundleId)) await moveOutOfTheWay(tools, app);
      break;
    }
  }
  return { ok: true };
}
