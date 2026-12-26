import * as Config from '../../../config/config.ts';
import { db, now } from '../../../lib/store.ts';
import type { Agent, RowBody } from '../../../types/data.ts';
import * as Brain from '../../memory/index.ts';
import type { JobReport } from '../types.ts';
import { commands, describe, inWords } from './programs.ts';

const LONG_STEP_MS = 15_000;
const WAIT_MS = 10_000;
const ROWS_READ = 24;
const TASK_LENGTH = 1500;
const ANSWER_LENGTH = 700;

const SYSTEM = [
  'You answer for a Bot that is in the middle of a long job, so the user gets a quick reply instead of waiting.',
  'You are given what the Bot was asked, its recent steps, what it is waiting on right now and the commands still running on the Mac.',
  'If the message asks how things are going, what happened or what the Bot is doing, answer it from the facts in one to three short sentences, in the first person as the Bot, warm and plain. Never guess beyond the facts; say what you can see.',
  'If the message asks the Bot to do something, change plan or stop, do not pretend it is done: say you will act on it as soon as the current step ends, and mention the Stop button if they want it to end now.',
  'UK English, never use dashes or em dashes.',
  'Reply with JSON only: {"reply": "..."}',
].join(' ');

export function inLongStep(info: JobReport | undefined): info is JobReport {
  if (!info || info.isResting) return false;
  const quiet = now() - info.lastActAt;
  const pending = info.pending.length ? now() - Math.min(...info.pending.map(({ since }) => since)) : 0;
  return Math.max(quiet, pending) >= LONG_STEP_MS;
}

function rowInWords(body: RowBody, botName: string) {
  if (body.kind === 'tool-call')
    return `step: ${body.name} ${String(body.summary || '').slice(0, 140)} [${body.status}]`;
  if (body.kind === 'notice') return `note: ${String(body.text).slice(0, 200)}`;
  const who = body.role === 'user' ? 'user' : botName;
  return `${who}: ${String(body.content || '').slice(0, 300)}`;
}
const recentRows = ({ id, name }: Agent) =>
  (db.transcripts[id] ?? [])
    .slice(-ROWS_READ)
    .filter(({ body }) => ['message', 'tool-call', 'notice'].includes(body.kind))
    .map(({ body }) => rowInWords(body, name))
    .join('\n');

const waitingOn = ({ pending }: JobReport) =>
  pending
    .map(({ name, summary, since }) => `${name} ${summary || ''} (for ${inWords(now() - since)})`)
    .join('; ');

async function question(agent: Agent, text: string, info?: JobReport) {
  const steps = recentRows(agent);
  const running = await commands(info?.pid);
  return [
    `Bot: ${agent.name}`,
    `Asked to do: ${String(info?.task || '').slice(0, TASK_LENGTH)}`,
    `Job running for: ${inWords(now() - (info?.startedAt || now()))}`,
    `Last activity: ${inWords(now() - (info?.lastActAt || now()))} ago`,
    `Waiting on: ${(info && waitingOn(info)) || 'nothing in particular'}`,
    `Commands still running: ${running.length ? describe(running) : 'none'}`,
    `Recent chat and steps:\n${steps}`,
    `\nThe user's new message: ${text}`,
  ].join('\n');
}

const nothingAfter = (ms: number) => new Promise<string>(resolve => setTimeout(() => resolve(''), ms));

function replyIn(text: string) {
  try {
    const { reply } = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
    return String(reply || '')
      .trim()
      .slice(0, ANSWER_LENGTH);
  } catch {
    return '';
  }
}

export async function answer(agentId: string, text: string, info?: JobReport) {
  if (!Config.apiReady()) return '';
  const agent = db.agents[agentId];
  if (!agent) return '';
  const asked = await question(agent, text, info);
  return replyIn(await Promise.race([Brain.haiku(SYSTEM, asked).catch(() => ''), nothingAfter(WAIT_MS)]));
}
