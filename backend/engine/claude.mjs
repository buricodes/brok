import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { now, save } from '../store.mjs';
import * as Accounts from '../accounts.mjs';
import * as Config from '../config.mjs';
import * as Models from '../models.mjs';
import * as Plugins from '../plugins.mjs';
import * as Secrets from '../secrets.mjs';
import { WORK } from '../skills.mjs';
import * as Transcript from '../transcript.mjs';
import * as Usage from '../usage.mjs';
import { failAlert, limitAlert } from './alerts.mjs';
import { afresh, afterLost, LOST } from './carryover.mjs';
import { claudeArguments } from './command.mjs';
import { ClaudeInput } from './input.mjs';
import { ClaudeReading } from './reading.mjs';
import { running } from './running.mjs';
import { dropQuestions } from './waiting.mjs';

const STALL_CHECK_MS = 60_000;
const INTERRUPTED = 130;
const sessionName = brain => (brain.lane === 'local' ? 'localSession' : 'sessionId');

function sessionOf({ agent, brain, fresh }) {
  if (fresh) return '';
  if (brain.account) {
    Accounts.carrySession(agent.id, agent.sessionId, agent.sessionHome || brain.account, brain.account);
    agent.sessionHome = brain.account;
  }
  return agent[sessionName(brain)];
}
function launch(program, turn, session) {
  const folder = path.join(WORK, turn.agent.id);
  fs.mkdirSync(folder, { recursive: true });
  return spawn(program, claudeArguments({ ...turn, session }), {
    cwd: folder,
    env: {
      ...process.env,
      PATH: Plugins.toolPath(),
      CLAUDECODE: '',
      MCP_TOOL_TIMEOUT: '86400000',
      ...turn.brain.env,
      ...Secrets.load(turn.agent.id),
    },
    stdio: ['pipe', 'pipe', 'pipe'],
  });
}
function openToMessages(state, input, fresh) {
  if (state.quiet) return;
  state.note = text => input.write(text);
  if (fresh) return;
  state.steer = text => {
    if (!input.write(text)) return false;
    state.asked += '\n\n' + text;
    return true;
  };
}
function recordUse({ agent, brain, fresh }, source, reading, ok) {
  if (!reading.result) return;
  const used = reading.used();
  const priced = () => (fresh ? reading.result.total_cost_usd || 0 : Usage.priceUsd(reading.model, used));
  Usage.record({
    agentId: agent.id,
    source,
    account: brain.account || 'local',
    via: brain.via,
    costUsd: brain.lane === 'local' ? 0 : priced(),
    input: used.input_tokens || 0,
    cacheRead: used.cache_read_input_tokens || 0,
    cacheWrite: used.cache_creation_input_tokens || 0,
    output: used.output_tokens || 0,
    ms: now() - reading.startedAt,
    ok,
  });
}

export function startClaude(turn, engine) {
  const { agent, brain, fresh, state, text } = turn;
  const transcript = state.tid || agent.id;
  const showError = message => {
    Transcript.append(transcript, { kind: 'notice', text: message });
    if (!state.quiet) failAlert(agent.id);
  };
  running.set(agent.id, state);
  const program = Config.claudeBin();
  if (!program) {
    showError('No agent found. Install Claude Code (or add an API key) in Settings.');
    return engine.finish(agent.id, state, false);
  }
  const session = sessionOf(turn);
  const child = launch(program, turn, session);
  const input = new ClaudeInput(child.stdin);
  let heldError = '';
  const reading = new ClaudeReading({
    agent,
    transcript,
    fresh,
    local: brain.lane === 'local',
    input,
    showError: (message, didNothing) => {
      if (session && didNothing) heldError = message;
      else showError(message);
    },
  });
  const source = Usage.sourceOf(text, fresh);
  const askedAtStart = (state.asked || '').length;
  input.write(text);
  state.child = child;
  state.info = () => reading.about(child.pid);
  openToMessages(state, input, fresh);
  Transcript.setLive(agent.id, true);

  const watch = setInterval(() => reading.checkStall(child.pid), STALL_CHECK_MS);
  let complaints = '';
  child.stdout.on('data', data => reading.read(data));
  child.stderr.on('data', data => (complaints += data));
  child.on('error', error => {
    complaints += `\nClaude Code could not start (${error.code || error.message})`;
  });
  child.on('close', code => {
    clearInterval(watch);
    input.isOpen = false;
    state.steer = state.note = null;
    reading.words.end();
    const errors = complaints + JSON.stringify(reading.result?.errors ?? '');
    if (session && reading.didNothing && LOST.test(errors)) {
      forgetSession(agent, brain);
      const asked = text + (state.asked || '').slice(askedAtStart);
      if (!state.quiet) return startClaude({ ...turn, text: afterLost(agent, asked) }, engine);
    }
    if (heldError) showError(heldError);
    dropQuestions(agent.id);
    reading.closeSteps(!!code);
    const ok = !code || code === INTERRUPTED;
    if (!ok && complaints.trim()) showError('Claude Code exited: ' + complaints.trim().split('\n').at(-1));
    if (!fresh) Models.markLane(agent, brain.lane);
    const carriesOn = checkLimit(turn, reading, ok);
    recordUse(turn, source, reading, ok);
    if (carriesOn) return carryOn(turn, reading, engine);
    const { result } = reading;
    const worked = state.quiet ? ok && !!result && !result.is_error : ok;
    return engine.finish(agent.id, state, worked, reading.words.said);
  });
}

function forgetSession(agent, brain) {
  delete agent[sessionName(brain)];
  if (brain.lane !== 'local') delete agent.contextTokens;
  save();
  console.log(`${agent.name}: the saved conversation is gone, starting a new one`);
}
function checkLimit({ agent, brain, fresh, state }, { result }, ok) {
  const ranOut =
    result && brain.account && Accounts.noteResult(result.result, ok && !result.is_error, brain.account);
  const carriesOn =
    ranOut && brain.via === 'plan' && !state.quiet && Models.covered(agent.id, { routine: fresh });
  if (ranOut && !carriesOn) limitAlert(agent.id, brain.account, fresh);
  state.failed = !!(ranOut || result?.is_error);
  return carriesOn;
}
function carryOn({ agent, fresh, state }, reading, engine) {
  running.delete(agent.id);
  const asked = [state.asked, ...state.queue].join('\n\n');
  const done = [...state.done, ...state.later];
  return engine.runTurn(agent.id, afresh(asked, [...reading.steps.values()]), done, fresh, state.tid);
}
