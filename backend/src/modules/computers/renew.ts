import type { Agent } from '../../types/data.ts';
import { available, isSwitchedOff } from './available.ts';
import { isRunning, portsOf, removeBox, syncLogins } from './boxes.ts';
import { boxName, docker, isDockerUp } from './docker.ts';
import { ensure } from './ensure.ts';
import { forgetUse, letGo, noteUse, renewing } from './inUse.ts';
import { findBot, saveRenewal, sharesLogins } from './repository.ts';
import * as SharedLogins from './sharedLogins/index.ts';
import { wait } from '../../lib/wait.ts';

interface RenewOptions {
  alone?: boolean;
  onStep?: (step: string) => void;
}
type Step = (step: string) => void;

const CLEAR_TRIES = 5;
const CLEAR_AGAIN_MS = 1000;

const diskOf = (name: string) => `${name}-home`;

export async function plan(agentId: string) {
  const name = boxName(agentId);
  const bot = findBot(agentId);
  if (isSwitchedOff()) return { can: false, why: 'Bot computers are switched off in Settings.' };
  if (!(await isDockerUp(4000)) || !(await available()))
    return {
      can: false,
      why: 'Docker is not running, so there is no computer to clean. Open Docker and try again.',
    };
  return {
    can: true,
    on: (await isRunning(name)) === true,
    shared: !bot?.privateLogins,
    step: renewing.get(name)?.step || '',
  };
}

export async function picture(agentId: string) {
  const name = boxName(agentId);
  const cdp = (await isRunning(name)) ? (await portsOf(name)).cdp : null;
  return cdp ? SharedLogins.shot(cdp).catch(() => null) : null;
}

async function closeOld(name: string, bot: Agent, isAlone: boolean) {
  if (sharesLogins(name)) await syncLogins();
  SharedLogins.forget(name);
  saveRenewal(bot, isAlone);
  await docker(['rm', '-f', name]);
  if ((await isRunning(name)) !== null)
    throw new Error('Docker did not close the old computer. Restart Docker and try again.');
}

async function clearDisk(disk: string) {
  for (let attempt = 1; ; attempt++) {
    await docker(['volume', 'rm', disk]);
    const { ok: isStillThere } = await docker(['volume', 'inspect', disk], 10_000);
    if (!isStillThere) return;
    if (attempt === CLEAR_TRIES)
      throw new Error('The old disk could not be cleared. Restart Docker and try again.');
    await wait(CLEAR_AGAIN_MS);
  }
}

async function startAfresh(agentId: string, bot: Agent, isAlone: boolean, step: Step) {
  const name = boxName(agentId);
  step('close');
  await closeOld(name, bot, isAlone);
  step('clear');
  await clearDisk(diskOf(name));
  step('new');
  const ports = await ensure(agentId, true);
  if (!ports?.novnc)
    throw new Error(
      `The old computer is cleared, but a new one did not start. It starts by itself when ${bot.name} needs it.`,
    );
  noteUse(name);
  step('done');
}

export function renew(agentId: string, { alone = false, onStep = () => {} }: RenewOptions = {}) {
  const name = boxName(agentId);
  const bot = findBot(agentId);
  if (!bot) throw new Error('That Bot is not there any more.');
  const running = renewing.get(name);
  if (running) return running.done;
  const renewal = { step: 'close', done: Promise.resolve() };
  renewing.set(name, renewal);
  renewal.done = startAfresh(agentId, bot, alone, step => {
    renewal.step = step;
    onStep(step);
  }).finally(() => renewing.delete(name));
  renewal.done.catch(() => {});
  return renewal.done;
}

export async function forgetBot(agentId: string) {
  const name = boxName(agentId);
  forgetUse(name);
  letGo(name);
  await removeBox(name);
  await docker(['volume', 'rm', diskOf(name)]);
}
