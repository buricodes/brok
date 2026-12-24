import { db, save, now } from './store.mjs';
import * as Approvals from './approvals.mjs';
import * as Aside from './aside.mjs';
import * as AskAgain from './askagain.mjs';
import * as BotComputer from './box.mjs';
import * as Config from './config.mjs';
import * as Control from './control.mjs';
import * as Focus from './focus.mjs';
import * as Handover from './handover.mjs';
import * as Inbox from './inbox.mjs';
import * as Jobs from './jobs.mjs';
import * as Later from './later.mjs';
import * as MacControl from './mac.mjs';
import * as Mcp from './mcp.mjs';
import * as Models from './models.mjs';
import * as Transcript from './transcript.mjs';
import * as Tricks from './tricks.mjs';
import * as Usage from './usage.mjs';
import { failAlert, sayStandIn } from './engine/alerts.mjs';
import { runApiTurn } from './engine/apiturn.mjs';
import { withRoutineNotes } from './engine/carryover.mjs';
import { startClaude } from './engine/claude.mjs';
import { running, runningIds } from './engine/running.mjs';
import { clearWaiting } from './engine/waiting.mjs';

export { noteRoutine, tellQuietly } from './engine/carryover.mjs';
export { runningIds };

export const MODELS = ['opus', 'sonnet', 'haiku'];
export const ACCESS = ['ask', 'auto', 'full'];

export function interrupt(agentId) {
  if (!running.get(agentId)?.waking) Jobs.stopping(agentId);
  MacControl.stop(agentId);
  running.get(agentId)?.child?.kill('SIGINT');
}
Control.wire(agentId => {
  if (agentId === db.settings.mainAgentId && !Control.pausedIds().includes(agentId)) return;
  for (let i = waitingBots.length - 1; i >= 0; i--)
    if (waitingBots[i].agentId === agentId) {
      const [w] = waitingBots.splice(i, 1);
      for (const f of w.done)
        try {
          f(false);
        } catch {}
    }
  const r = running.get(agentId);
  if (r) {
    r.queue.length = 0;
    interrupt(agentId);
  }
});

export function kickstart(agentId) {
  sendUserMessage(
    agentId,
    '[Brok system] You were just created by the user and this is the start of your chat. Introduce yourself in two or three short, warm sentences, based on your name and purpose, and ask what they would like help with. Do not use any tools.',
  );
}

// Parallelism: each Bot runs one turn at a time; across Bots at most C.maxParallel() run at once (Brok setup).
const waitingBots = [];
export function sendUserMessage(agentId, text, onDone, opts = {}) {
  const r = running.get(agentId);
  if (opts.rowId && (r || waitingBots.some(w => w.agentId === agentId))) {
    const row = Transcript.find(agentId, opts.rowId);
    if (row) Transcript.update(agentId, row, { waiting: true });
  }
  if (r?.steer) return steerTurn(agentId, r, text, onDone, opts);
  if (r) {
    r.queue.push(text);
    if (onDone) r.later.push(onDone);
    return;
  }
  const w = waitingBots.find(x => x.agentId === agentId && !x.fresh);
  if (w) {
    w.text += '\n\n' + text;
    if (onDone) w.done.push(onDone);
    return;
  }
  if (running.size >= Config.maxParallel() || waitingBots.some(x => x.agentId === agentId)) {
    waitingBots.push({ agentId, text, done: onDone ? [onDone] : [] });
    Transcript.setLive(agentId, true);
    return;
  }
  runTurn(agentId, text, onDone ? [onDone] : []);
}

const MIDJOB =
  '[The user sent this while you were working. Read it now, act on it if it changes anything, and carry on with the job.]';
async function steerTurn(agentId, r, text, onDone, opts) {
  let reply = '';
  if (opts.fromUser && Aside.inLongStep(r.info?.())) {
    const tx = r.tid || agentId;
    reply = await Aside.answer(agentId, text, r.info()).catch(() => '');
    if (reply) Transcript.append(tx, { kind: 'message', role: 'assistant', content: reply, aside: true });
  }
  const note = reply
    ? `${MIDJOB.slice(0, -1)} While you were busy, a quick reply already went to them for you: "${reply}". Do not repeat it.]`
    : MIDJOB;
  const body = opts.fromUser ? `${note}\n\n${text}` : text;
  if (running.get(agentId) === r && r.steer(body)) {
    Approvals.setTask(agentId, `${Approvals.taskOf(agentId)}\n\nThen: ${text}`.trim());
    if (onDone) r.done.push(onDone);
    return;
  }
  sendUserMessage(agentId, text, onDone);
}

export async function liveReading(agentId) {
  const r = running.get(agentId);
  const info = r?.info?.();
  if (!info) return { running: !!r };
  const read = await Aside.reading(info.pid);
  return { running: true, startedAt: info.startedAt, lastActAt: info.lastActAt, ...read };
}

export async function stopStep(agentId) {
  const r = running.get(agentId);
  const name = db.agents[agentId]?.name || 'The Bot';
  if (!r?.info) return { error: `${name} is not running a job right now.` };
  const procs = await Aside.tree(r.info().pid);
  if (!procs.length)
    return {
      error: `${name} is not running a command right now, so there is no step to stop. Stop ends the whole job.`,
    };
  const shown = procs
    .filter(p => !/shell-snapshots|^\/bin\/(zsh|bash|sh) -c/.test(p.cmd))
    .map(p => p.cmd.slice(0, 80));
  for (const p of procs)
    try {
      process.kill(p.pid, 'SIGTERM');
    } catch {}
  setTimeout(() => {
    for (const p of procs)
      try {
        process.kill(p.pid, 'SIGKILL');
      } catch {}
  }, 3000);
  const what = shown.length ? shown.map(c => `\`${c}\``).join(', ') : 'the running command';
  Transcript.append(r.tid || agentId, {
    kind: 'notice',
    text: `You stopped ${what}. ${name} carries on with the job.`,
  });
  r.steer?.(
    `[The user stopped the command you were running (${what}). Do not start it again unless they ask. Tell them in one line where things stand and what you will do next.]`,
  );
  return { ok: true, stopped: shown };
}

export function runFresh(agentId, text, onDone, tid) {
  if (running.has(agentId) || running.size >= Config.maxParallel()) {
    waitingBots.push({ agentId, text, done: onDone ? [onDone] : [], fresh: true, tid });
    Transcript.setLive(agentId, true);
    return;
  }
  runTurn(agentId, text, onDone ? [onDone] : [], true, tid);
}
function nextWaiting() {
  while (running.size < Config.maxParallel()) {
    const i = waitingBots.findIndex(w => !running.has(w.agentId));
    if (i < 0) return;
    const [w] = waitingBots.splice(i, 1);
    runTurn(w.agentId, w.text, w.done, w.fresh, w.tid);
  }
}
function finish(agentId, state, ok, said) {
  running.delete(agentId);
  Transcript.setLive(agentId, false);
  Mcp.routineRuns.delete(agentId);
  if (!state.queue.length && !waitingBots.some(w => w.agentId === agentId)) clearWaiting(agentId);
  if (ok) Inbox.recovered(agentId);
  if (!state.quiet && !state.tid) {
    Jobs.turnEnd(agentId, ok && !state.failed, said);
    AskAgain.asked(agentId, ok && !state.failed ? Jobs.question(said) : '');
  }
  for (const f of state.done)
    try {
      f(ok, said);
    } catch {}
  if (state.queue.length) runTurn(agentId, state.queue.join('\n\n'), state.later);
  else if (!state.quiet && ok && Handover.isDue(db.agents[agentId]) && startHandover(agentId)) return;
  else nextWaiting();
}

const onPlan = agentId => {
  const c = Models.choiceOf(agentId);
  return (
    Config.mode() !== 'api' &&
    (c.via === 'plan' || (c.provider === 'anthropic' && db.settings.mainAgentId !== agentId))
  );
};
export const canHandOver = agentId => !!db.agents[agentId]?.sessionId && onPlan(agentId);
export function startHandover(agentId) {
  const agent = db.agents[agentId];
  if (
    !canHandOver(agentId) ||
    running.has(agentId) ||
    running.size >= Config.maxParallel() ||
    Control.blocked(agentId)
  )
    return false;
  const recent = Handover.recentMessages(agentId);
  const tid = 'handover:' + agentId;
  agent.handoverTriedAt = now();
  save();
  const hold = { child: { kill() {} }, queue: [], done: [], later: [] };
  running.set(agentId, hold);
  Transcript.setLive(agentId, true);
  const onDone = (ok, said) => {
    const note = ok ? Handover.parse(said) : null;
    delete db.transcripts[tid];
    if (!note) {
      if (agent.wantsFresh)
        Transcript.append(agentId, {
          kind: 'notice',
          text: `${agent.name} could not save its notes yet, so it is still in the same conversation. It will try again after a later message.`,
        });
      save();
      return console.log(`handover for ${agent.name} did not finish, keeping the current session`);
    }
    Handover.complete(agent, note, recent);
    Transcript.append(agentId, {
      kind: 'notice',
      text: `${agent.name} saved its habits and notes, and carried on in a lighter session.`,
    });
  };
  const state = { queue: hold.queue, done: [onDone], later: hold.later, tid, quiet: true };
  Models.resolve(agentId).then(
    brain => {
      if (brain.lane !== 'claude') {
        delete db.transcripts[tid];
        running.set(agentId, state);
        state.done = [];
        return finish(agentId, state, false);
      }
      startClaude({ agent, text: Handover.PROMPT, state, computer: null, fresh: false, brain }, ENGINE);
    },
    () => {
      running.set(agentId, state);
      finish(agentId, state, false);
    },
  );
  return true;
}
// Quiet weekly self-reflection: a Bot that has grown folds it into who it is, so personality develops over time
// instead of only when it happens to remember mid-task. Needs no computer, so it never wakes a box.
const REFLECT = '[Brok reflection]';
const REFLECT_MS = 7 * 24 * 60 * 60_000;
function maybeReflect() {
  for (const [id, agent] of Object.entries(db.agents)) {
    agent.lastReflectAt ??= agent.createdAtMs || now();
    if (now() - agent.lastReflectAt < REFLECT_MS) continue;
    agent.lastReflectAt = now();
    if (!(db.transcripts[id]?.length > 1)) {
      save();
      continue;
    }
    save();
    sendUserMessage(
      id,
      REFLECT +
        ' Take a quiet moment to reflect on your recent chats with the user. If you have grown as a character, update who you are with evolve_self: your voice, your humour, opinions you hold, running jokes between you, and how you two work best together. Fold any lasting facts into remember and repeatable know-how into save_skill. Keep this to a sentence or two, do not notify the user, and do not start any task.',
    );
  }
}
setInterval(maybeReflect, 6 * 60 * 60_000).unref();

Usage.backfill();
Tricks.wire((agentId, text) => running.get(agentId)?.note?.(text));
function runTurn(agentId, text, done = [], fresh = false, tid = null) {
  Approvals.setTask(agentId, text);
  const agent = db.agents[agentId];
  if (!agent) {
    for (const f of done)
      try {
        f(false);
      } catch {}
    return nextWaiting();
  }
  const stop = Control.blocked(agentId);
  if (stop) {
    Control.refuse(agentId, tid, stop);
    Jobs.refused(agentId, text, stop.kind);
    Transcript.setLive(agentId, false);
    for (const f of done)
      try {
        f(false);
      } catch {}
    return nextWaiting();
  }
  // hold the slot while the Bot's computer wakes up
  const hold = { waking: true, child: { kill() {} }, queue: [], done, later: [] };
  running.set(agentId, hold);
  Transcript.setLive(agentId, true);
  if (fresh) Mcp.routineRuns.add(agentId);
  else Jobs.turnStart(agentId, text);
  const boxP =
    db.settings.mainAgentId === agentId || text.startsWith(REFLECT)
      ? Promise.resolve(null)
      : BotComputer.ensure(agentId).catch(() => null);
  const focusP =
    !fresh && db.settings.mainAgentId === agentId && /^\[voice\]/.test(text)
      ? Focus.voiceNote().catch(() => '')
      : Promise.resolve('');
  const brainP = Models.resolve(agentId, { routine: fresh }).catch(e => ({ error: e.message }));
  Promise.all([boxP, focusP, brainP]).then(([box, focus, brain]) => {
    running.delete(agentId);
    if (focus) text = focus + text;
    if (!fresh && db.settings.mainAgentId === agentId) {
      const note = MacControl.cardNote();
      if (note) text = note + text;
    }
    const state = fresh
      ? { queue: hold.queue, done, later: hold.later, tid }
      : { queue: [], done: [...done, ...hold.later], later: [] };
    if (brain.error) {
      Transcript.append(tid || agentId, { kind: 'notice', text: 'The Bot hit an error: ' + brain.error });
      running.set(agentId, state);
      failAlert(agentId);
      return finish(agentId, state, false);
    }
    state.asked = [text, ...hold.queue].join('\n\n');
    if (brain.standIn) sayStandIn(agentId, tid, brain);
    const merged = fresh
      ? text
      : Models.catchUp(agent, brain.lane, Handover.withRecent(agent, withRoutineNotes(agent, state.asked)));
    const turn = { agent, text: merged, state, computer: box, fresh, brain };
    if (brain.kind === 'api') return runApiTurn(turn, ENGINE);
    startClaude(turn, ENGINE);
  });
}

const ENGINE = { finish, runTurn };
Later.use({ sendUserMessage, runningIds });
