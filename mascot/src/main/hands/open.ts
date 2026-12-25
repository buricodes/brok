import { execFile } from 'node:child_process';
import { wait } from '../lib/wait.ts';
import type { MacApp } from '../native/types.ts';
import type { Result, Tools } from './types.ts';

const OPEN_MS = 15_000;
const TRIES = 30;
const TRY_EVERY_MS = 120;
const LINK_TRIES = 3;

const runOpen = (given: string[]) =>
  new Promise<{ ok: boolean; text: string }>(resolve =>
    execFile('/usr/bin/open', given, { timeout: OPEN_MS }, (error, output, problem) =>
      resolve({ ok: !error, text: String(problem || output || '').trim() }),
    ),
  );

function findNamed(apps: MacApp[], target: string, known: Set<number>) {
  const wanted = target.toLowerCase();
  return (
    apps.find(app => app.name.toLowerCase() === wanted) ||
    apps.find(app => app.name.toLowerCase().includes(wanted)) ||
    apps.find(app => !known.has(app.pid))
  );
}

export async function openTarget({ askNow, job }: Tools, { target }: { target: string }): Result {
  const isLink = /^[a-z][a-z0-9+.-]*:/i.test(target) || target.startsWith('/');
  const known = new Set(askNow('running').map(app => app.pid));
  const opened = await runOpen(['-g', ...(isLink ? [target] : ['-a', target])]);
  if (!opened.ok) return { error: opened.text || `Could not open ${target}.` };
  const url = target.startsWith('/') ? `file://${encodeURI(target)}` : target;
  const handler = isLink ? askNow('handler', { url }).bundleId : '';
  for (let tried = 0; tried < TRIES; tried++) {
    await wait(TRY_EVERY_MS);
    const apps = askNow('running');
    const app = isLink ? apps.find(each => each.bundleId === handler) : findNamed(apps, target, known);
    if (app && (!isLink || tried > LINK_TRIES)) {
      job.app = app;
      break;
    }
  }
  return { ok: true };
}
