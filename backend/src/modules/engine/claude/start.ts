import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import * as Config from '../../../config/config.ts';
import { save } from '../../../lib/store.ts';
import * as Transcript from '../../../lib/transcript.ts';
import { Accounts } from '../../accounts/index.ts';
import { Secrets } from '../../approvals/index.ts';
import * as Models from '../../models/index.ts';
import * as Plugins from '../../plugins/index.ts';
import { WORK } from '../../skills/index.ts';
import * as Privacy from '../../privacy/index.ts';
import * as Usage from '../../usage/usage.ts';
import { failAlert, limitAlert } from '../alerts.ts';
import { afresh, afterLost, LOST } from '../carryOver.ts';
import { running } from '../running.ts';
import type { ClaudeTurn, Engine, Job } from '../types.ts';
import { dropQuestions } from '../waiting.ts';
import { afterAnswer } from './afterAnswer.ts';
import { claudeArguments } from './command.ts';
import { ClaudeInput } from './input.ts';
import { guardedEnvironment } from './ownSettings.ts';
import { outOfSight } from './privateFiles.ts';
import { ClaudeReading } from './reading.ts';
import { recordUse } from './use.ts';

interface Run {
  turn: ClaudeTurn;
  engine: Engine;
  session?: string | null;
  source: string;
  askedAtStart: number;
  input: ClaudeInput;
  reading: ClaudeReading;
  heldError: string;
  complaints: string;
}

const STALL_CHECK_MS = 60_000;
const INTERRUPTED = 130;
const NO_PROGRAM = 'No agent found. Install Claude Code (or add an API key) in Settings.';

const sessionName = ({ lane }: ClaudeTurn['brain']) => (lane === 'local' ? 'localSession' : 'sessionId');
const transcriptOf = ({ agent, state }: ClaudeTurn) => state.tid || agent.id;

function showError(turn: ClaudeTurn, message: string) {
  Transcript.append(transcriptOf(turn), { kind: 'notice', text: message });
  if (!turn.state.quiet) failAlert(turn.agent.id);
}

function sessionOf({ agent, brain, fresh }: ClaudeTurn) {
  if (fresh) return '';
  if (brain.account) {
    Accounts.carrySession(agent.id, agent.sessionId, agent.sessionHome || brain.account, brain.account);
    agent.sessionHome = brain.account;
  }
  return agent[sessionName(brain)];
}
function forgetSession({ agent, brain }: ClaudeTurn) {
  delete agent[sessionName(brain)];
  if (brain.lane !== 'local') delete agent.contextTokens;
  save();
  console.log(`${agent.name}: the saved conversation is gone, starting a new one`);
}

function launch(program: string, turn: ClaudeTurn, session?: string | null) {
  const folder = path.join(WORK, turn.agent.id);
  fs.mkdirSync(folder, { recursive: true });
  const { shown, forget } = outOfSight(claudeArguments({ ...turn, session }));
  const child = spawn(program, shown, {
    cwd: folder,
    env: {
      ...process.env,
      PATH: Plugins.toolPath(),
      CLAUDECODE: '',
      MCP_TOOL_TIMEOUT: '86400000',
      ...turn.brain.env,
      ...Secrets.load(turn.agent.id),
      ...guardedEnvironment(),
    },
    stdio: ['pipe', 'pipe', 'pipe'],
  });
  child.on('close', forget);
  return child;
}

function openToMessages(state: Job, input: ClaudeInput, fresh: boolean) {
  if (state.quiet) return;
  state.note = text => input.write(text);
  if (fresh) return;
  state.steer = text => {
    if (!input.write(text)) return false;
    state.asked += '\n\n' + text;
    return true;
  };
}

function runOf(
  turn: ClaudeTurn,
  engine: Engine,
  session: string | null | undefined,
  input: ClaudeInput,
): Run {
  const { agent, brain, fresh, state, text } = turn;
  const reading = new ClaudeReading({
    agent,
    transcript: transcriptOf(turn),
    fresh,
    local: brain.lane === 'local',
    input,
    showError: (message, didNothing) => {
      if (session && didNothing) run.heldError = message;
      else showError(turn, message);
    },
  });
  const run: Run = {
    turn,
    engine,
    session,
    source: Usage.sourceOf(text, fresh),
    askedAtStart: (state.asked || '').length,
    input,
    reading,
    heldError: '',
    complaints: '',
  };
  return run;
}

function checkLimit({ agent, brain, fresh, state }: ClaudeTurn, { result }: ClaudeReading, ok: boolean) {
  const ranOut =
    result && brain.account && Accounts.noteResult(result.result, ok && !result.is_error, brain.account);
  const carriesOn =
    ranOut && brain.via === 'plan' && !state.quiet && Models.covered(agent.id, { routine: fresh });
  if (ranOut && !carriesOn) limitAlert(agent.id, brain.account!, fresh);
  state.failed = !!(ranOut || result?.is_error);
  return carriesOn;
}
function carryOn({ turn, reading, engine }: Run) {
  const { agent, fresh, state } = turn;
  running.delete(agent.id);
  const asked = [state.asked, ...state.queue].join('\n\n');
  const done = [...state.done, ...state.later];
  return engine.runTurn(agent.id, afresh(asked, [...reading.steps.values()]), done, fresh, state.tid);
}

function lostSession({ session, reading, complaints }: Run) {
  const errors = complaints + JSON.stringify(reading.result?.errors ?? '');
  return session && reading.didNothing && LOST.test(errors);
}

function ended(run: Run, code: number | null) {
  const { turn, engine, input, reading, askedAtStart } = run;
  const { agent, brain, fresh, state, text } = turn;
  input.isOpen = false;
  state.steer = state.note = null;
  reading.words.end();
  if (lostSession(run)) {
    forgetSession(turn);
    const asked = text + (state.asked || '').slice(askedAtStart);
    if (!state.quiet) return startClaude({ ...turn, text: afterLost(agent, asked) }, engine);
  }
  if (run.heldError) showError(turn, run.heldError);
  dropQuestions(agent.id);
  reading.closeSteps(!!code);
  const ok = !code || code === INTERRUPTED;
  const complaints = run.complaints.trim();
  if (!ok && complaints) showError(turn, 'Claude Code exited: ' + complaints.split('\n').at(-1));
  if (!fresh) Models.markLane(agent, brain.lane);
  const carriesOn = checkLimit(turn, reading, ok);
  recordUse(turn, run.source, reading, ok);
  if (carriesOn) return carryOn(run);
  const { result } = reading;
  const worked = state.quiet ? ok && !!result && !result.is_error : ok;
  return engine.finish(agent.id, state, worked, reading.words.said);
}

export function startClaude(turn: ClaudeTurn, engine: Engine): void {
  const { agent, fresh, state, text } = turn;
  running.set(agent.id, state);
  const program = Config.claudeBin();
  if (!program) {
    showError(turn, NO_PROGRAM);
    return engine.finish(agent.id, state, false);
  }
  const session = sessionOf(turn);
  const child = launch(program, turn, session);
  const run = runOf(
    turn,
    engine,
    session,
    new ClaudeInput(child.stdin, words => Privacy.cleanFor(agent.id, words)),
  );
  const { input, reading } = run;
  const keepsServers = !fresh && !state.quiet;
  const { transcript } = reading;
  reading.onAnswer = () => afterAnswer({ name: agent.name, transcript, child, input, reading, keepsServers });
  input.write(text);
  state.child = child;
  state.info = () => reading.about(child.pid);
  openToMessages(state, input, fresh);
  if (!state.isTidying) Transcript.setLive(agent.id, true);

  const watch = setInterval(() => reading.checkStall(child.pid), STALL_CHECK_MS);
  child.stdout.on('data', data => reading.read(data));
  child.stderr.on('data', data => (run.complaints += data));
  child.on('error', (error: NodeJS.ErrnoException) => {
    run.complaints += `\nClaude Code could not start (${error.code || error.message})`;
  });
  child.on('close', code => {
    clearInterval(watch);
    ended(run, code);
  });
}
