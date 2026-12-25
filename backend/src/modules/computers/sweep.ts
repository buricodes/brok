import { isSwitchedOff } from './available.ts';
import { listLive, putToSleep, removeBox, syncLogins } from './boxes.ts';
import { budget } from './budget.ts';
import { docker, isDockerUp, linesOf } from './docker.ts';
import { busyBoxes, lastUseOf, noteUse } from './inUse.ts';

const SWEEP_EVERY_MS = 60_000;

async function listStopped() {
  const given = ['ps', '-a', '--filter', 'label=brok.box=1', '--filter', 'status=exited'];
  return linesOf((await docker([...given, '--format', '{{.Names}}'], 10_000)).out);
}

async function sweep() {
  const { idleMs } = budget();
  const busy = busyBoxes();
  const live = await listLive();
  for (const name of live) if (!lastUseOf(name) || busy.has(name)) noteUse(name);
  for (const name of live)
    if (Date.now() - lastUseOf(name)! > idleMs && !busy.has(name)) await putToSleep(name);
  for (const name of await listStopped()) await removeBox(name);
  await syncLogins();
}

async function sweepIfUp() {
  if (await isDockerUp(3000)) await sweep();
}

export function startSweeping() {
  setInterval(() => {
    if (!isSwitchedOff()) sweepIfUp().catch(() => {});
  }, SWEEP_EVERY_MS).unref();
}
