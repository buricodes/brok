import fs from 'node:fs';
import path from 'node:path';
import { db, now, save } from '../store.mjs';
import * as ApiAgent from '../apiagent.mjs';
import * as Approvals from '../approvals.mjs';
import * as BotComputer from '../box.mjs';
import * as Mcp from '../mcp.mjs';
import * as Models from '../models.mjs';
import * as Secrets from '../secrets.mjs';
import { WORK } from '../skills.mjs';
import * as Transcript from '../transcript.mjs';
import * as Tricks from '../tricks.mjs';
import * as Usage from '../usage.mjs';
import { failAlert } from './alerts.mjs';
import { systemPrompt } from './prompt.mjs';
import { running } from './running.mjs';
import { endStep, startStep } from './steps.mjs';
import { clearWaiting, dropQuestions } from './waiting.mjs';
import { StreamedWords } from './words.mjs';

const HISTORY_MAX = 80;

function historyOf(agentId, brain) {
  db.apiHistory ??= {};
  return (db.apiHistory[brain.lane === 'api:open' ? agentId + ':open' : agentId] ??= []);
}
// cut only at user turns, so tool calls stay paired with their results
function trimHistory(history) {
  while (history.length > HISTORY_MAX) {
    const cut = history.findIndex(
      (message, i) => i > 0 && message.role === 'user' && typeof message.content === 'string',
    );
    if (cut <= 0) break;
    history.splice(0, cut);
  }
}
function promptFor({ agent, brain, computer, fresh }) {
  const prompt = systemPrompt(agent, fresh, brain).replace('mcp__brok__*', 'brok_*');
  if (!computer?.cdp) return prompt;
  return `${prompt}\n\nYou have your own Linux computer the user can watch; run commands in it with Bash: ${BotComputer.shellPrefix(agent.id)} '<command>'`;
}
function counter() {
  const used = { costUsd: 0, input: 0, cacheRead: 0, cacheWrite: 0, output: 0 };
  const add = (model, usage) => {
    used.costUsd += Usage.priceUsd(model, usage);
    used.input += usage.input_tokens || 0;
    used.cacheRead += usage.cache_read_input_tokens || 0;
    used.cacheWrite += usage.cache_creation_input_tokens || 0;
    used.output += usage.output_tokens || 0;
  };
  return { used, add };
}

export async function runApiTurn(turn, engine) {
  const { agent, brain, fresh, state, text } = turn;
  const agentId = agent.id;
  const transcript = state.tid || agentId;
  const folder = path.join(WORK, agentId);
  fs.mkdirSync(folder, { recursive: true });
  clearWaiting(agentId);
  const stopper = new AbortController();
  state.child = { kill: () => stopper.abort() };
  running.set(agentId, state);
  Transcript.setLive(agentId, true);
  const history = fresh ? [] : historyOf(agentId, brain);
  const words = new StreamedWords(transcript);
  const { used, add } = counter();
  const startedAt = now();
  const source = Usage.sourceOf(text, fresh);
  let ok = true;
  try {
    await ApiAgent.turn(text, {
      onUsage: add,
      brain: brain.brain,
      system: promptFor(turn),
      history,
      cwd: folder,
      env: { ...Secrets.load(agentId) },
      signal: stopper.signal,
      brokTools: Mcp.toolSpecs(),
      callBrok: (name, input) => Mcp.callTool(agentId, name, input),
      approve: (tool, input) => Approvals.decide(agentId, tool, input),
      guard: (tool, input, result) => Tricks.clean(agentId, tool, input, result),
      onText: part => words.add(part),
      onTextEnd: () => words.end(),
      onTool: (name, input) => startStep(agentId, transcript, name, input),
      onToolDone: (row, worked, result) => endStep(transcript, row, worked, result),
    });
  } catch (error) {
    ok = false;
    if (!stopper.signal.aborted) {
      Transcript.append(transcript, { kind: 'notice', text: 'The Bot hit an error: ' + error.message });
      failAlert(agentId);
    }
  }
  words.end();
  dropQuestions(agentId);
  trimHistory(history);
  save();
  if (!fresh) Models.markLane(agent, brain.lane);
  if (used.input || used.output)
    Usage.record({
      ...used,
      agentId,
      source,
      account: 'api',
      via: brain.via,
      provider: brain.provider,
      ms: now() - startedAt,
      ok,
    });
  engine.finish(agentId, state, ok, words.said);
}
