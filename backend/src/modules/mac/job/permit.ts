import * as Approvals from '../../approvals/index.ts';
import * as MacGuard from '../guard.ts';
import { askHands } from '../hands.ts';
import type { HandsAnswers, LiveState, Step, Verdict } from '../types.ts';
import { stop } from './current.ts';
import type { Job } from './types.ts';

type AskedFirst = Parameters<typeof Approvals.askFirst>[1];
type ShellVerdict = Extract<Verdict, { verdict: 'shell' }>;
type AskVerdict = Extract<Verdict, { verdict: 'ask' }>;

const WATCH_EVERY_MS = 400;

async function stopOnEscape() {
  const touched = await askHands('touched');
  if (touched.stopped === 'escape') stop(null, 'escape');
}

async function waitForUser<Answer>(job: Job, question: () => Promise<Answer>) {
  job.waiting = true;
  const watching = setInterval(() => stopOnEscape().catch(() => {}), WATCH_EVERY_MS);
  try {
    return await question();
  } finally {
    clearInterval(watching);
    job.waiting = false;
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

async function askForStep(job: Job, { what, key }: AskVerdict, app: string) {
  const isAllowed = await waitForUser(job, () =>
    Approvals.askFirst(job.agentId, {
      command: `${app}: ${what}`,
      summary: `I want to ${what}.`,
      key: `mac:${key}`,
      what: `${what} in ${app}`,
    } as AskedFirst),
  );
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
  else await askForStep(job, checked, app);
  return true;
}
