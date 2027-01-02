import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { inBackend } from '../../lib/backendFolder.ts';
import * as Platform from '../../lib/platform.ts';
import { available, ensureDocker } from './available.ts';
import { isRunning, listLive, portsOf, putToSleep, removeBox, syncLogins } from './boxes.ts';
import { browserKey, headersFor, screenKey } from './boxKeys.ts';
import { budget } from './budget.ts';
import { HEARING_ROOM, IMAGE, boxName, docker } from './docker.ts';
import { busyBoxes, lastUseOf, letGo, noteUse, renewing } from './inUse.ts';
import { sharesLogins } from './repository.ts';
import { wait } from '../../lib/wait.ts';

interface BoxStatus {
  state: string;
  vncUrl?: string;
}

const ROOM_WAIT_MS = 45_000;
const ROOM_CHECK_MS = 5000;
const START_MS = 120_000;
const BROWSER_CHECKS = 40;
const BROWSER_CHECK_MS = 500;
const NETWORK = 'brok-computers';
const KEPT_APART = 'com.docker.network.bridge.enable_icc=false';
const script = (name: string) => fs.readFileSync(inBackend('box', name), 'utf8');

export const LIBRARY = process.env.BROK_LIBRARY || path.join(os.homedir(), 'Brok/library');

async function makeRoom(agentId: string) {
  const { max } = budget();
  const until = Date.now() + ROOM_WAIT_MS;
  while (true) {
    const others = (await listLive()).filter(name => name !== boxName(agentId));
    if (others.length < max) return true;
    const busy = busyBoxes(agentId);
    const [longestAtRest] = others
      .filter(name => !busy.has(name))
      .sort((one, other) => (lastUseOf(one) || 0) - (lastUseOf(other) || 0));
    if (longestAtRest) {
      await putToSleep(longestAtRest);
      continue;
    }
    if (Date.now() > until) return false;
    await wait(ROOM_CHECK_MS);
  }
}

async function startBox(name: string) {
  await docker(['network', 'create', '--opt', KEPT_APART, NETWORK]);
  fs.mkdirSync(LIBRARY, { recursive: true });
  const { shm, memory } = budget();
  const given = [
    ['run', '-d', '--name', name, '--hostname', name],
    [`--shm-size=${shm}`, `--memory=${memory}`, `--memory-swap=${memory}`, '--cpus=2'],
    ['--label', 'brok.box=1', '--network', NETWORK],
    ['-e', `BOX_KEY=${browserKey(name)}`, '-e', `SCREEN_KEY=${screenKey(name)}`],
    ['-e', `BOX_GATE=${script('gate.py')}`],
    ['-p', '127.0.0.1::6080', '-p', '127.0.0.1::9223'],
    ['-v', `${name}-home:/home/box`, '-v', `${LIBRARY}:/home/box/library`],
    name === boxName(HEARING_ROOM) ? ['-e', 'BOX_HEARS=1'] : [],
    Platform.MAC ? [] : ['--add-host', 'host.docker.internal:host-gateway'],
    ['--entrypoint', '/usr/bin/tini', IMAGE, '--', 'bash', '-c', script('start.sh')],
  ].flat();
  return docker(given, START_MS);
}

const browserAnswers = (cdp: number) =>
  fetch(`http://127.0.0.1:${cdp}/json/version`, { headers: headersFor(cdp) }).then(
    ({ ok }) => ok,
    () => false,
  );

async function waitForBrowser(name: string) {
  for (let check = 0; check < BROWSER_CHECKS; check++) {
    const ports = await portsOf(name);
    if (ports.novnc && ports.cdp && (await browserAnswers(ports.cdp))) {
      if (sharesLogins(name)) await syncLogins();
      return ports;
    }
    await wait(BROWSER_CHECK_MS);
  }
  return portsOf(name);
}

const starting = new Map<string, ReturnType<typeof start>>();

async function start(agentId: string) {
  const name = boxName(agentId);
  await ensureDocker();
  if (!(await available())) return null;
  noteUse(name);
  const running = await isRunning(name);
  if (running) return waitForBrowser(name);
  if (running === false) await removeBox(name);
  if (!(await makeRoom(agentId))) return null;
  const { ok } = await startBox(name);
  return ok ? waitForBrowser(name) : null;
}

async function startOnce(agentId: string) {
  const name = boxName(agentId);
  await renewing.get(name)?.done.catch(() => {});
  return start(agentId);
}

export function ensure(agentId: string, isRenewing = false) {
  if (isRenewing) return start(agentId);
  const name = boxName(agentId);
  const underWay = starting.get(name);
  if (underWay) return underWay;
  const started = startOnce(agentId).finally(() => starting.delete(name));
  starting.set(name, started);
  return started;
}

export async function wakeFor(agentId: string, command: unknown) {
  const isForIt = String(command ?? '').includes(boxName(agentId));
  if (isForIt && !(await isRunning(boxName(agentId)))) await ensure(agentId);
}

export async function restart(agentId: string) {
  await putToSleep(boxName(agentId));
  return ensure(agentId);
}

export async function rest(agentId: string) {
  const name = boxName(agentId);
  letGo(name);
  if (await isRunning(name)) await putToSleep(name);
}

export async function awake(agentId: string) {
  const name = boxName(agentId);
  return (await isRunning(name)) ? (await portsOf(name)).cdp || 0 : 0;
}

const showScreen = (name: string, novnc?: number | null): BoxStatus | null =>
  novnc
    ? {
        state: 'running',
        vncUrl: `http://127.0.0.1:${novnc}/vnc.html?autoconnect=1&resize=scale&reconnect=1&show_dot=1&path=websockify#password=${screenKey(name)}`,
      }
    : null;

export async function status(agentId: string, wake?: boolean): Promise<BoxStatus | null> {
  if (wake) await ensureDocker();
  if (!(await available())) return null;
  const name = boxName(agentId);
  const running = await isRunning(name);
  if (wake) return showScreen(name, (await ensure(agentId))?.novnc);
  if (!running) return { state: 'hibernated' };
  return showScreen(name, (await portsOf(name)).novnc);
}
