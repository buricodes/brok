import { screen } from 'electron';
import type { Frame } from '../native/types.ts';
import { wait } from '../lib/wait.ts';
import type { MacApp, WindowItems } from '../native/types.ts';
import { canHaveOwnWindow } from './browsers.ts';
import { OFF_LIMITS } from './limits.ts';
import { placeOf } from '../screen/choose.ts';
import type { Tools } from './types.ts';
import { untilStill } from './untilStill.ts';

const LOOK_AGAIN_MS = 100;
const NO_CHANGE_AFTER_MS = 600;
const NO_PAGE_AFTER_MS = 1200;
const ITEMS_COMPARED = 80;
const ENOUGH_ITEMS = 3;
const PLENTY_OF_ITEMS = 60;
const STEADY_SHARE = 0.9;
const SURE_AFTER_MS = 2000;
const PICTURE_STILL_MS = 260;
const OPENED_PATIENCE_MS = 5000;
const OPENED_STILL_MS = 1000;
const BLANK_PAGE = /^(about:|[a-z]+:\/\/(newtab|new-tab|startpage))/i;
const HOLDS_TEXT = new Set(['TextField', 'TextArea', 'SearchField', 'ComboBox']);

interface Patience {
  patienceMs: number;
  changed: boolean;
}

const rectangleOf = ({ x, y, w, h }: Frame) => ({ x, y, width: w, height: h });

function readWindow({ ask, job }: Tools, app: MacApp) {
  job.wakeful.note(app);
  return ask('tree', { pid: app.pid });
}

const linesOf = ({ title = '', items = [] }: WindowItems) => [
  title,
  ...items
    .slice(0, ITEMS_COMPARED)
    .map(({ role = '', label = '', value = '', selected }) =>
      [role, label, HOLDS_TEXT.has(role) ? '' : value, selected ? 'selected' : ''].join('|'),
    ),
];

function isStillThe(old: string[], last: string[], now: string[]) {
  const known = new Set(old);
  const steady = new Set(last);
  return now.length === old.length && now.every(line => known.has(line) || !steady.has(line));
}

function isSteady(before: string[], now: string[]) {
  const known = new Set(before);
  const kept = now.filter(line => known.has(line)).length;
  return kept >= Math.max(before.length, now.length) * STEADY_SHARE;
}

function isLoaded({ page, items = [] }: WindowItems, app: MacApp, changed: boolean) {
  if (!page) return !changed || !canHaveOwnWindow(app.bundleId);
  if (changed && BLANK_PAGE.test(page.url || '')) return false;
  return page.loaded !== false || items.length >= PLENTY_OF_ITEMS;
}

async function settledWindow(tools: Tools, app: MacApp, patience: Patience) {
  const { job, ownWindow } = tools;
  const { changed } = patience;
  const wakesFor = job.wakeful.stillWakingFor(app);
  const patienceMs = Math.max(wakesFor, patience.patienceMs);
  const started = Date.now();
  const passed = () => Date.now() - started;
  let seen = await readWindow(tools, app);
  let last = linesOf(seen);
  let steadySince = Date.now();
  while (passed() < patienceMs) {
    await wait(LOOK_AGAIN_MS);
    seen = await readWindow(tools, app);
    const now = linesOf(seen);
    const isReady = isSteady(last, now) && (seen.items || []).length > ENOUGH_ITEMS;
    const isUnchanged = changed && isStillThe(job.lastSeen, last, now);
    if (!isReady || seen.page) steadySince = Date.now();
    last = now;
    if (!isReady) continue;
    if (!isLoaded(seen, app, changed || wakesFor > 0)) {
      const isStuck = !seen.page && Date.now() - steadySince >= Math.max(NO_PAGE_AFTER_MS, wakesFor);
      if (isStuck && !(await ownWindow.isLoading(app))) break;
      continue;
    }
    if (!isUnchanged) break;
    if (passed() >= NO_CHANGE_AFTER_MS && !(await ownWindow.isLoading(app))) break;
  }
  job.lastSeen = last;
  job.hasActed = false;
  if (hasNoList(seen, app) && passed() >= SURE_AFTER_MS) job.drawsItself.add(app.pid);
  return seen;
}

const hasNoList = ({ page, items = [] }: WindowItems, app: MacApp) =>
  !page && items.length <= ENOUGH_ITEMS && !canHaveOwnWindow(app.bundleId);

async function settledPicture(tools: Tools, app: MacApp, { patienceMs, changed }: Patience) {
  const { job } = tools;
  await untilStill(tools, {
    before: job.lastPictured,
    mostMs: patienceMs,
    stillForMs: patienceMs >= OPENED_PATIENCE_MS ? OPENED_STILL_MS : PICTURE_STILL_MS,
    noChangeAfterMs: changed ? NO_CHANGE_AFTER_MS : 0,
  });
  const seen = await readWindow(tools, app);
  if (hasNoList(seen, app)) return seen;
  job.drawsItself.delete(app.pid);
  return null;
}

export async function noteBefore({ ask, job }: Tools) {
  const { app } = job;
  if (job.hasActed && app && !job.drawsItself.has(app.pid))
    job.lastSeen = linesOf(await ask('tree', { pid: app.pid, glance: true }));
  job.hasActed = true;
}

export async function see(tools: Tools, patience: Patience) {
  const { askNow, job } = tools;
  job.softFocus = null;
  job.noteSeen();
  const app = job.currentApp();
  const running = askNow('running').map(each => each.name);
  if (!app) return { app: '', closed: job.closedApp, items: [], running };
  job.app = app;
  if (OFF_LIMITS.has(app.bundleId)) return { app: app.name, offLimits: true, running, items: [] };
  job.pointer.feel('read');
  const picture = job.drawsItself.has(app.pid) ? await settledPicture(tools, app, patience) : null;
  const seen = picture || (await settledWindow(tools, app, patience));
  job.window = seen.window || null;
  if (job.on) job.pointer.readIn(seen.window);
  const place =
    seen.window && placeOf(screen.getAllDisplays(), screen.getDisplayMatching(rectangleOf(seen.window)));
  return {
    ...seen,
    ...(place ? { place } : {}),
    app: app.name,
    bundleId: app.bundleId,
    pid: app.pid,
    running,
  };
}
