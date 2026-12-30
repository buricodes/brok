import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as Config from '../../../config/config.ts';
import { now } from '../../../lib/store.ts';
import { Accounts } from '../../accounts/index.ts';
import * as Usage from '../../usage/usage.ts';
import { askHands } from '../hands.ts';
import { endAct } from './beginAct.ts';
import { showWork } from './card.ts';
import { currentJob, passOnUnheard, setCurrentJob, stop } from './current.ts';
import { drive } from './drive.ts';
import type { Hearing } from './early/hearing.ts';
import { freshJob, noteLastJob } from './lastJob.ts';
import { chooseMind, modelOf } from './mind.ts';
import { prepareLine } from './plan/spare.ts';
import { NEEDS_ACCESS } from './showScreen.ts';
import { whenShortIsOver } from './short/index.ts';
import type { Job, Mind, Report } from './types.ts';
import { rememberWay } from './ways.ts';

const CAPTURES = path.join(os.homedir(), 'Brok/captures');
const DOWNLOADS = path.join(os.homedir(), 'Downloads');
const UNFINISHED_DOWNLOAD = /\.(crdownload|download|part)$/;
const LONGEST_GOAL = 4000;
const WATCH_EVERY_MS = 400;
const NO_KEY =
  "This is not switched on: using the user's Mac needs Claude Code signed in on this Mac, or an Anthropic key, both set up by the user in Settings, Accounts and keys. Never ask for the key in this chat. If they did not ask for something on their Mac, do not mention this and just answer them.";
const STOPPED: Record<string, string> = {
  stop: 'The user stopped you.',
  escape: 'The user pressed Escape twice to stop you.',
};

function newJob(agentId: string, goal: string, mind: Mind): Job {
  const beganAt = now();
  const folderName = new Date(beganAt).toISOString().slice(0, 19).replace(/[:T]/g, '-');
  return {
    id: `${beganAt}`,
    mind,
    agentId,
    goal: goal.slice(0, LONGEST_GOAL),
    beganAt,
    startedAt: beganAt,
    doing: 'Looking at the screen',
    steps: [],
    acts: [],
    steers: [],
    files: [],
    screen: {},
    shot: null,
    line: '',
    linePid: 0,
    typed: false,
    rounds: 0,
    thinkMs: 0,
    stepsMs: 0,
    aheadMs: 0,
    lookMs: 0,
    failsInARow: 0,
    saidNo: false,
    waiting: false,
    stopped: '',
    abort: new AbortController(),
    folder: path.join(CAPTURES, folderName),
    use: { costUsd: 0, input: 0, cacheRead: 0, cacheWrite: 0, output: 0 },
  };
}

async function stopWhenTouched() {
  const touched = await askHands('touched');
  if (touched.stopped) stop(null, touched.stopped);
}
const watchForEscape = (job: Job) =>
  setInterval(() => {
    if (!job.waiting && !job.stopped) stopWhenTouched().catch(() => {});
  }, WATCH_EVERY_MS);

function newDownloads(since: number) {
  try {
    return fs
      .readdirSync(DOWNLOADS)
      .filter(name => !name.startsWith('.') && !UNFINISHED_DOWNLOAD.test(name))
      .map(name => path.join(DOWNLOADS, name))
      .filter(file => fs.statSync(file).birthtimeMs >= since);
  } catch {
    return [];
  }
}

function writeDownCost(
  { agentId, mind, beganAt, use, rounds, thinkMs, stepsMs, aheadMs, lookMs }: Job,
  stopped: string,
  isDone: boolean,
) {
  const ms = now() - beganAt;
  if (rounds)
    Usage.record({
      agentId,
      source: 'user',
      account: mind.isOnPlan ? Accounts.planAccount() : 'api',
      ...use,
      ms,
      ok: isDone,
    });
  console.log(
    `use_mac on the ${mind.isOnPlan ? 'plan' : 'key'} (${modelOf(mind)}) ${rounds} rounds, ${ms} ms, ${thinkMs} ms thinking, ${stepsMs} ms on steps after it (${aheadMs} ms ahead), ${lookMs} ms looking, ${use.cacheRead} of ${use.input + use.cacheRead + use.cacheWrite} tokens cached, $${use.costUsd.toFixed(4)}, ${stopped || (isDone ? 'done' : 'not done')}`,
  );
}

const cutShort = ({ steps }: Job, stopped: string): Report => ({
  done: false,
  report: `${STOPPED[stopped] || 'It stopped early.'} Got as far as: ${steps.slice(-5).join('; ') || 'nothing yet'}. Do not start again unless they ask.`,
});

async function endJob(job: Job, given: Report | null): Promise<Report> {
  clearInterval(job.escWatch);
  job.claude?.close();
  const { stopped } = job;
  const isDone = !stopped && !!given?.done;
  await askHands('end', { done: isDone }).catch(() => {});
  endAct(job);
  showWork(job, isDone ? 'done' : stopped ? 'stopped' : 'unfinished');
  writeDownCost(job, stopped, !!given?.done);
  const report = given || cutShort(job, stopped);
  if (job.rounds && !job.isDropped)
    noteLastJob({ goal: job.hearing?.said || job.goal, report: report.report, app: job.screen.app || '' });
  if (!job.isDropped) rememberWay(job, isDone);
  report.files = [...job.files, ...newDownloads(job.beganAt)];
  const unheard = stopped ? [] : job.steers;
  setCurrentJob(null);
  passOnUnheard(unheard);
  return report;
}

const describeReport = ({ done, report, files = [] }: Report) =>
  [
    done ? 'Done.' : 'Not finished.',
    report,
    files.length ? `Files saved on this Mac:\n${files.join('\n')}` : '',
  ]
    .filter(Boolean)
    .join('\n\n');

const showIfRunning = (job: Job) => {
  if (currentJob() === job && !job.stopped) showWork(job);
};

interface EarlyStart {
  hearing: Hearing;
  target: string;
}

export async function runJob(agentId: string, goal: string, early?: EarlyStart) {
  if (currentJob()) return 'Already using the Mac for something else. Wait for that to finish.';
  const mind = chooseMind();
  if (!mind) return NO_KEY;
  const job = newJob(agentId, goal, mind);
  if (early) {
    Object.assign(job, { hearing: early.hearing, opensFirst: early.target });
    void early.hearing.waitForWhole(job.abort.signal).then(() => showIfRunning(job));
  }
  setCurrentJob(job);
  if (mind.isOnPlan) prepareLine(modelOf(mind)!);
  let report: Report | null = null;
  try {
    await whenShortIsOver();
    const began = await askHands('begin', {
      speed: Config.get().macSpeed || 'normal',
      goal: job.goal,
      lastApp: freshJob()?.app || '',
    });
    if (began.error) return began.error === 'accessibility' ? NEEDS_ACCESS : began.error;
    job.ownWindow = began.ownWindow;
    job.escWatch = watchForEscape(job);
    job.pointed = await askHands('pointed').catch(() => null);
    report = await drive(job);
  } catch (error) {
    if (!job.stopped) throw error;
  } finally {
    report = await endJob(job, report);
  }
  return describeReport(report);
}
