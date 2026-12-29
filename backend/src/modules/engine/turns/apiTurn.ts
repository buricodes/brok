import fs from 'node:fs';
import path from 'node:path';
import { db, now, save } from '../../../lib/store.ts';
import * as Approvals from '../../approvals/index.ts';
import * as BotComputer from '../../computers/index.ts';
import * as Mcp from '../../tools/index.ts';
import * as Models from '../../models/index.ts';
import { Secrets, Tricks } from '../../approvals/index.ts';
import { WORK } from '../../skills/index.ts';
import * as Transcript from '../../../lib/transcript.ts';
import * as Privacy from '../../privacy/index.ts';
import * as Usage from '../../usage/usage.ts';
import { failAlert } from '../alerts.ts';
import { systemPrompt } from '../prompt/index.ts';
import { running } from '../running.ts';
import { endStep, startStep } from '../steps.ts';
import { MID_JOB } from '../prompt/texts.ts';
import { clearWaiting, dropQuestions } from '../waiting.ts';
import { StreamedWords } from '../words.ts';
import type { Row } from '../../../types/data.ts';
import type { Message } from '../../models/types.ts';
import type { ApiTurn, Engine, StepInput, TokenUse } from '../types.ts';

const HISTORY_MAX = 80;
const ON_A_SMALL_MODEL =
  '\n\nYou run on a small model on this computer, with a short list of tools. Only use tools from that list. Use Bash to work with files and run commands. When a job needs something you do not have, such as email, connected apps or a browser, say so in one sentence and suggest another model in Settings, Models.';

function historyOf(agentId: string, brain: ApiTurn['brain']) {
  db.apiHistory ??= {};
  return (db.apiHistory[brain.lane === 'api:open' ? agentId + ':open' : agentId] ??= []);
}
function trimHistory(history: Message[]) {
  while (history.length > HISTORY_MAX) {
    const cut = history.findIndex(
      (message, i) => i > 0 && message.role === 'user' && typeof message.content === 'string',
    );
    if (cut <= 0) break;
    history.splice(0, cut);
  }
}
function promptFor({ agent, brain, hasComputer, fresh }: ApiTurn) {
  const limits = brain.isSmall
    ? `${ON_A_SMALL_MODEL} Your own folder is ${path.join(WORK, agent.id)}, and Bash starts there.`
    : '';
  const prompt = systemPrompt(agent, fresh, brain).replace('mcp__brok__*', 'brok_*') + limits;
  if (!hasComputer) return prompt;
  return `${prompt}\n\nYou have your own Linux computer the user can watch; run commands in it with Bash: ${BotComputer.shellPrefix(agent.id)} '<command>'`;
}
function counter() {
  const used = { costUsd: 0, input: 0, cacheRead: 0, cacheWrite: 0, output: 0 };
  const add = (model: string, usage: TokenUse) => {
    used.costUsd += Usage.priceUsd(model, usage);
    used.input += usage.input_tokens || 0;
    used.cacheRead += usage.cache_read_input_tokens || 0;
    used.cacheWrite += usage.cache_creation_input_tokens || 0;
    used.output += usage.output_tokens || 0;
  };
  return { used, add };
}

interface Run {
  turn: ApiTurn;
  transcript: string;
  words: StreamedWords;
  signal: AbortSignal;
}

function takeWaiting({ agent, state, fresh }: ApiTurn) {
  if (fresh || state.tid || !state.queue.length) return '';
  const texts = state.queue.splice(0);
  const asked = texts.filter(text => state.fromUser?.has(text));
  if (asked.length)
    Approvals.setTask(agent.id, [Approvals.taskOf(agent.id), ...asked].join('\n\nThen: ').trim());
  state.done.push(...state.later.splice(0));
  clearWaiting(agent.id);
  return texts.map(text => (asked.includes(text) ? `${MID_JOB}\n\n${text}` : text)).join('\n\n');
}

function hooksOf({ turn, transcript, words }: Run) {
  const agentId = turn.agent.id;
  return {
    callBrok: (name: string, input: StepInput) => Mcp.callTool(agentId, name, input),
    approve: (tool: string, input: StepInput) => Approvals.decideAndWake(agentId, tool, input),
    clean: (result: string, folders: string[]) => Privacy.cleanFor(agentId, result, folders),
    guard: (tool: string, input: StepInput, result: string) => Tricks.clean(agentId, tool, input, result),
    takeWaiting: () => Privacy.cleanFor(agentId, takeWaiting(turn)),
    onText: (part: string) => words.add(part),
    onTextEnd: () => words.end(),
    onTool: (name: string, input: StepInput) => startStep(agentId, transcript, name, input),
    onToolDone: (row: Row, worked: boolean, result: unknown) => endStep(transcript, row, worked, result),
  };
}
async function answered(run: Run, history: Message[], onUsage: ReturnType<typeof counter>['add']) {
  const { turn, transcript, signal } = run;
  const agentId = turn.agent.id;
  const cwd = path.join(WORK, agentId);
  try {
    await Models.turn(Privacy.cleanFor(agentId, turn.text), {
      onUsage,
      brain: turn.brain.brain,
      system: Privacy.cleanFor(agentId, promptFor(turn)),
      history,
      cwd,
      env: { ...Secrets.load(agentId) },
      signal,
      brokTools: Mcp.toolSpecs(turn.brain.isSmall),
      isSmall: turn.brain.isSmall,
      room: turn.brain.room,
      ...hooksOf(run),
    });
    return true;
  } catch (error) {
    if (signal.aborted) return false;
    const text = 'The Bot hit an error: ' + (error as Error).message;
    Transcript.append(transcript, { kind: 'notice', text });
    failAlert(agentId);
    return false;
  }
}

function begin(turn: ApiTurn): Run {
  const { agent, state } = turn;
  const transcript = state.tid || agent.id;
  fs.mkdirSync(path.join(WORK, agent.id), { recursive: true });
  clearWaiting(agent.id);
  const stopper = new AbortController();
  state.child = { kill: () => stopper.abort() };
  running.set(agent.id, state);
  Transcript.setLive(agent.id, true);
  return { turn, transcript, words: new StreamedWords(transcript), signal: stopper.signal };
}

export async function runApiTurn(turn: ApiTurn, engine: Engine) {
  const { agent, brain, fresh, state, text } = turn;
  const run = begin(turn);
  const history = fresh ? [] : historyOf(agent.id, brain);
  const { used, add } = counter();
  const startedAt = now();
  const source = Usage.sourceOf(text, fresh);
  const ok = await answered(run, history, add);
  run.words.end();
  dropQuestions(agent.id);
  trimHistory(history);
  save();
  if (!fresh) Models.markLane(agent, brain.lane);
  if (used.input || used.output)
    Usage.record({
      ...used,
      agentId: agent.id,
      source,
      account: 'api',
      via: brain.via,
      provider: brain.provider,
      ms: now() - startedAt,
      ok,
    });
  engine.finish(agent.id, state, ok, run.words.said);
}
