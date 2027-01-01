import fs from 'node:fs';
import os from 'node:os';
import * as Approvals from '../../approvals/index.ts';
import * as MacGuard from '../guard.ts';
import { askHands } from '../hands.ts';
import type { HandsAnswers, LiveState, Step, Verdict } from '../types.ts';
import { showWork } from './card.ts';
import { stop } from './current.ts';
import { placeToDelete } from './deleting.ts';
import type { FileTarget } from './fileTarget.ts';
import type { Job } from './types.ts';

type AskedFirst = Parameters<typeof Approvals.askFirst>[1];
type ShellVerdict = Extract<Verdict, { verdict: 'shell' }>;
type AskVerdict = Extract<Verdict, { verdict: 'ask' }>;

const LONGEST_QUOTE = 200;
const WATCH_EVERY_MS = 400;

async function stopOnEscape() {
  const touched = await askHands('touched');
  if (touched.stopped === 'escape') stop(null, 'escape');
}

async function waitForUser<Answer>(job: Job, question: () => Promise<Answer>) {
  job.waiting = true;
  showWork(job);
  askHands('waiting', { on: true }).catch(() => {});
  const watching = setInterval(() => stopOnEscape().catch(() => {}), WATCH_EVERY_MS);
  try {
    return await question();
  } finally {
    clearInterval(watching);
    job.waiting = false;
    if (!job.stopped) showWork(job);
    askHands('waiting', { on: false }).catch(() => {});
    const since: HandsAnswers['settle'] = await askHands('settle').catch(() => ({}));
    if (since.escapes) stop(null, 'escape');
  }
}

async function askForCommand(job: Job, { line }: ShellVerdict, app: string) {
  const decision = await waitForUser(job, () =>
    Approvals.decide(job.agentId, 'Bash', {
      command: line,
      description: `I want to type “${line.slice(0, 300)}” into ${app}`,
    }),
  );
  if (decision.behavior === 'allow') return;
  job.saidNo = true;
  throw new Error((decision as { message: string }).message);
}

function sendingOf({ screen }: Job, { what, key }: AskVerdict, step: Step, live: LiveState) {
  const words = live.focused?.tail?.trim().slice(-LONGEST_QUOTE);
  if (step.kind !== 'key' || step.keys !== 'return' || !key.startsWith('send:') || !words)
    return { what, chat: '' };
  const page = screen.page?.url;
  const said = `send “${words}” in ${live.app?.name}`;
  if (!page) return { what: said, chat: '' };
  return {
    what: `${said}, and carry on writing in this same chat until this job is over`,
    chat: `${page} ${live.focused?.label}`,
  };
}

async function askForStep(job: Job, verdict: AskVerdict, app: string, step: Step, live: LiveState) {
  const { key } = verdict;
  const { what: sending, chat } = sendingOf(job, verdict, step, live);
  if (chat && job.agreedSends?.has(chat)) return;
  const place = await placeToDelete(job, key, live);
  if (place && job.agreedDeletes?.has(place)) return;
  const what = place ? `${sending}, and other things I select there until this job is over` : sending;
  const isAllowed = await waitForUser(job, () =>
    Approvals.askFirst(job.agentId, {
      command: `${app}: ${what}`,
      summary: `I want to ${what}.`,
      key: `mac:${key}`,
      what: `${verdict.what} in ${app}`,
    } as AskedFirst),
  );
  if (isAllowed && place) (job.agreedDeletes ||= new Set()).add(place);
  if (isAllowed && chat) (job.agreedSends ||= new Set()).add(chat);
  if (isAllowed) return;
  job.saidNo = true;
  throw new Error('The user said no to this. Do not try it another way.');
}

export async function permit(job: Job, step: Step, live: LiveState) {
  const checked = MacGuard.check(step, live);
  const app = live.app?.name || 'this Mac';
  if (checked.verdict === 'ok') return false;
  if (checked.verdict === 'refuse') throw new Error(checked.why);
  if (checked.verdict === 'ask' && !checked.final && Approvals.runsEverything(job.agentId)) return false;
  if (checked.verdict === 'shell') await askForCommand(job, checked, app);
  else await askForStep(job, checked, app, step, live);
  return true;
}

export async function askBeforeSaving(job: Job, { file, isThere, isForAgents }: FileTarget) {
  const where = file.replace(fs.realpathSync(os.homedir()), '~');
  const note = isForAgents ? ', which other AI tools read as instructions' : '';
  const what = `${isThere ? 'replace' : 'save'} ${where}${note}`;
  const isAllowed = await waitForUser(job, () =>
    Approvals.askFirst(job.agentId, {
      command: what,
      summary: `I want to ${what}.`,
      key: `mac:save:${file}`,
      what,
    } as AskedFirst),
  );
  if (isAllowed) return;
  job.saidNo = true;
  throw new Error('The user said no to this. Do not try it another way.');
}
