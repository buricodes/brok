import { notePort } from './boxKeys.ts';
import { docker, linesOf } from './docker.ts';
import { busyBoxes, forgetUse } from './inUse.ts';
import { sharesLogins } from './repository.ts';
import * as SharedLogins from './sharedLogins/index.ts';
import type { DockerAnswer, Ports, SharedBox } from './types.ts';

const QUICK_MS = 10_000;
const CLEAN_MS = 20_000;
const CLEAR_CACHES =
  'rm -rf ~/.chrome/Default/Cache ~/.chrome/Default/"Code Cache" ~/.chrome/Default/"Service Worker"/CacheStorage ~/.chrome/GrShaderCache ~/.cache';

const readPort = ({ out }: DockerAnswer) => Number(out.split('\n')[0]?.split(':').pop()) || null;

export async function portsOf(name: string): Promise<Ports> {
  const novnc = await docker(['port', name, '6080/tcp']);
  const cdp = await docker(['port', name, '9223/tcp']);
  const ports = { novnc: readPort(novnc), cdp: readPort(cdp) };
  if (ports.cdp) notePort(ports.cdp, name);
  return ports;
}

export async function listLive() {
  const given = ['ps', '--filter', 'label=brok.box=1', '--format', '{{.Names}}'];
  const { ok, out } = await docker(given, QUICK_MS);
  return ok ? linesOf(out) : [];
}

export async function isRunning(name: string) {
  const { ok, out } = await docker(['inspect', '-f', '{{.State.Running}}', name], QUICK_MS);
  return ok ? out === 'true' : null;
}

export async function removeBox(name: string) {
  SharedLogins.forget(name);
  await docker(['rm', '-f', name]);
}

async function sharedBoxes() {
  const boxes: SharedBox[] = [];
  for (const name of await listLive()) {
    if (!sharesLogins(name)) continue;
    const { cdp } = await portsOf(name);
    if (cdp) boxes.push({ name, cdp });
  }
  return boxes;
}
export const syncLogins = async () => SharedLogins.sync(await sharedBoxes());

export async function putToSleep(name: string) {
  await syncLogins();
  SharedLogins.forget(name);
  await docker(['exec', name, 'bash', '-c', CLEAR_CACHES], CLEAN_MS);
  if (busyBoxes().has(name)) return;
  await docker(['rm', '-f', name]);
  forgetUse(name);
}
