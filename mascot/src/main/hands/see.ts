import { wait } from '../lib/wait.ts';
import type { MacApp, WindowItems } from '../native/types.ts';
import { OFF_LIMITS } from './limits.ts';
import type { Tools } from './types.ts';

const LOOK_AGAIN_MS = 160;
const ITEMS_COMPARED = 60;
const ENOUGH_ITEMS = 3;

function readWindow({ ask, job }: Tools, app: MacApp) {
  job.woken.add(app.pid);
  return ask('tree', { pid: app.pid });
}

const fingerprint = ({ title, items = [] }: WindowItems) =>
  `${title}|${items.length}|${items
    .slice(0, ITEMS_COMPARED)
    .map(item => item.label)
    .join('')}`;

async function settledWindow(tools: Tools, app: MacApp, patienceMs: number) {
  const until = Date.now() + patienceMs;
  let seen = await readWindow(tools, app);
  let last = fingerprint(seen);
  while (Date.now() < until) {
    await wait(LOOK_AGAIN_MS);
    seen = await readWindow(tools, app);
    const now = fingerprint(seen);
    if (now === last && (seen.items || []).length > ENOUGH_ITEMS) break;
    last = now;
  }
  return seen;
}

export async function see(tools: Tools, { patienceMs }: { patienceMs: number }) {
  const { askNow, job } = tools;
  job.softFocus = null;
  const app = job.currentApp();
  const running = askNow('running').map(each => each.name);
  if (!app) return { app: '', items: [], running };
  job.app = app;
  if (OFF_LIMITS.has(app.bundleId)) return { app: app.name, offLimits: true, running, items: [] };
  const seen = await settledWindow(tools, app, patienceMs);
  job.window = seen.window || null;
  return { ...seen, app: app.name, bundleId: app.bundleId, pid: app.pid, running };
}
