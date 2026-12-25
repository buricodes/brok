import * as Config from '../../config/config.ts';
import { mascotPost } from '../../lib/notchLink.ts';
import { Accounts } from '../accounts/index.ts';
import * as BotComputer from '../computers/index.ts';
import { signedInAccount } from './brains.ts';
import { guideOf, planId } from './guides/index.ts';
import { openJob, start, stopJob } from './jobs/jobs.ts';
import { out, use } from './notes/notes.ts';
import { vaults } from './notes/vaults.ts';
import { page, settled } from './page.ts';
import { forgetNotesFolder, markMet, markWelcomed, wasDockerReady } from './repository.ts';
import type { SetupInput } from './types.ts';

const NOTCH_TIME = 3000;
const MOST_VAULTS = 6;
const DONE = { ok: true };

async function save(input: SetupInput) {
  const plan = guideOf(planId(input.item, input.brain));
  if (!plan?.save) throw new Error('Unknown step');
  stopJob(input.item);
  await plan.save(String(input.value || '').trim(), input);
  return DONE;
}

async function useSignedInAccount() {
  const account = await signedInAccount();
  if (!account) return;
  if (account.current) Config.set({ agentMode: 'claude' });
  else await Accounts.select(account.id);
}

async function lookAgain(input: SetupInput) {
  BotComputer.available.reset();
  Accounts.recheck();
  await guideOf(planId(input.item, input.brain))?.check?.();
  if (input.item === 'brain' && input.brain === 'claude') await useSignedInAccount();
  return page(input);
}

async function isDockerAsleep() {
  if (!wasDockerReady()) return false;
  const computer = (await settled(BotComputer.info(), {})) as { dockerInstalled?: boolean };
  return !!computer.dockerInstalled;
}

async function itemsLeft() {
  const { items } = await page();
  const isAsleep = await isDockerAsleep();
  const left = Object.keys(items).filter(item => !items[item]!.any && !(item === 'docker' && isAsleep));
  return { left };
}

async function showNotch({ on }: { on?: boolean }) {
  try {
    const answer = await mascotPost(`/tour?on=${on ? 1 : 0}`, {}, { timeoutMs: NOTCH_TIME });
    const { x, y } = await answer.json();
    return { shown: !!on && Number.isFinite(y), x, y };
  } catch {
    return { shown: false };
  }
}

export const OPS = {
  welcome: (input: { brain?: string }) => page(input),
  'welcome-run': (input: SetupInput) => start(input.item, input),
  'welcome-answer': ({ item, value }: SetupInput) => {
    openJob(item).answer?.({ value: value ?? '' });
    return DONE;
  },
  'welcome-stop': ({ item }: SetupInput) => {
    stopJob(item);
    return DONE;
  },
  'welcome-save': save,
  'welcome-check': lookAgain,
  'welcome-left': itemsLeft,
  'welcome-notch': showNotch,
  'welcome-met': () => {
    markMet();
    return DONE;
  },
  'welcome-done': () => {
    markWelcomed();
    Config.set({ setupDone: true });
    return DONE;
  },
  notes: () => ({ notes: out(), vaults: vaults().slice(0, MOST_VAULTS) }),
  'notes-use': async ({ path }: { path?: string }) => ({ notes: await use(path) }),
  'notes-forget': () => {
    forgetNotesFolder();
    return DONE;
  },
};
