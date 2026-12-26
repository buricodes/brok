import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as Config from '../../../config/config.ts';
import { now } from '../../../lib/store.ts';
import type { Config as Settings } from '../../../types/config.ts';
import * as Usage from '../../usage/usage.ts';
import { askHands } from '../hands.ts';
import { currentJob, passOnUnheard, setCurrentJob, stop } from './current.ts';
import { drive } from './drive.ts';
import { chooseMind } from './mind.ts';
import { NEEDS_ACCESS } from './showScreen.ts';
import type { Job, Report } from './types.ts';

const CAPTURES = path.join(os.homedir(), 'Brok/captures');
const DOWNLOADS = path.join(os.homedir(), 'Downloads');
const UNFINISHED_DOWNLOAD = /\.(crdownload|download|part)$/;
const LONGEST_GOAL = 4000;
const WATCH_EVERY_MS = 400;
const NO_KEY =
  "This is not switched on: using the user's Mac needs an Anthropic key, added by the user in Settings, Accounts and keys. It is a model key, the Mac itself has none. Never ask for the key in this chat. If they did not ask for something on their Mac, do not mention this and just answer them.";
const STOPPED: Record<string, string> = {
  stop: 'The user stopped you.',
  escape: 'The user pressed Escape twice to stop you.',
};

function newJob(agentId: string, goal: string, mind: Settings): Job {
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
    steers: [],
    files: [],
    screen: {},
    shot: null,
    line: '',
    linePid: 0,
    typed: false,
    rounds: 0,
    thinkMs: 0,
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

function writeDownCost({ agentId, beganAt, use, rounds, thinkMs }: Job, stopped: string, isDone: boolean) {
  const ms = now() - beganAt;
  if (rounds) Usage.record({ agentId, source: 'user', account: 'api', ...use, ms, ok: isDone });
  console.log(
    `use_mac ${rounds} rounds, ${ms} ms, ${thinkMs} ms thinking, $${use.costUsd.toFixed(4)}, ${stopped || (isDone ? 'done' : 'not done')}`,
  );
}

const cutShort = ({ steps }: Job, stopped: string): Report => ({
  done: false,
  report: `${STOPPED[stopped] || 'It stopped early.'} Got as far as: ${steps.slice(-5).join('; ') || 'nothing yet'}. Do not start again unless they ask.`,
});

async function endJob(job: Job, given: Report | null): Promise<Report> {
  clearInterval(job.escWatch);
  const { stopped } = job;
  await askHands('end').catch(() => {});
  writeDownCost(job, stopped, !!given?.done);
  const report = given || cutShort(job, stopped);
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

export async function useMac(agentId: string, goal: string) {
  if (currentJob()) return 'Already using the Mac for something else. Wait for that to finish.';
  const mind = chooseMind();
  if (!mind) return NO_KEY;
  const job = newJob(agentId, goal, mind);
  setCurrentJob(job);
  let report: Report | null = null;
  try {
    const began = await askHands('begin', { speed: Config.get().macSpeed || 'normal' });
    if (began.error) return began.error === 'accessibility' ? NEEDS_ACCESS : began.error;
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
