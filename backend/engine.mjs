// Brok engine: each Bot turn is a headless Claude Code run, resumed per Bot so it remembers the conversation.
// Claude stream-json is mapped onto transcript entries (assistant messages stream in place, tools as tool-call rows).
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { db, save, now, rid } from './store.mjs';
import * as T from './transcript.mjs';
import * as C from './config.mjs';
import * as BX from './box.mjs';
import * as API from './apiagent.mjs';
import * as MCPT from './mcp.mjs';
import { urlFor } from './mcp.mjs';
import { PORT } from './server.mjs';
import * as A from './approvals.mjs';
import * as ASK from './asks.mjs';
import * as FORM from './forms.mjs';
import * as SEC from './secrets.mjs';

import { WORK } from './skills.mjs';
// Bundled browser tool, run with Brok's own Node (the background service has no node/npx on PATH).
const PLAYWRIGHT_MCP = fileURLToPath(new URL('./node_modules/@playwright/mcp/cli.js', import.meta.url));
const running = new Map(); // agentId -> {child, queue}

const CHROME_PROMPT = `You can also drive the user's own Google Chrome (their real, logged-in browser) with the claude-in-chrome tools. ` +
  `Use it only when the user asks you to use their Chrome, or when a task needs a site they are logged in to there and your own computer isn't logged in. ` +
  `Open your own tabs rather than taking over theirs, never close tabs you didn't open, and don't touch other sites while you're there.`;

function boxPrompt(agentId) {
  return `You also have your own computer: a Linux desktop with Chromium that the user can watch live in your Computer tab. ` +
    `Use your browser tools (mcp__browser__*) for anything on the web that needs a real browser (logging in, clicking, forms, reading dynamic pages). ` +
    `For a shell inside your computer run: ${BX.shellPrefix(agentId)} '<command>'. Your Mac tools (shell, files) still work on the user's Mac.`;
}

function systemPrompt(agent) {
  return [
    `You are ${agent.name}, a personal Bot in the user's Brok app on their Mac. ${agent.purpose ? 'Your purpose: ' + agent.purpose + '.' : ''}`,
    agent.description ? `Instructions from the user: ${agent.description}` : '',
    'You can use the computer through your tools (shell, files, web). Reply conversationally and concisely in Markdown; the user reads your replies in a chat window.',
    'You also have Brok tools (mcp__brok__*): create/list/update/delete routines (scheduled prompts you run yourself), ask the user a question with options and wait for the answer (ask_user), ask for several fields at once with a form (ask_form), draft an iMessage for the user to send (draft_imessage), remember/forget facts about the user, save reusable skills (save_skill), update your own evolving personality (evolve_self), send the user files (send_file: images, PDFs, exports appear right in the chat), ask for API keys/passwords securely (request_secret; never ask for secrets in plain chat), notify the user with a macOS notification, and list/message the other Bots. When the user asks for something recurring ("every morning", "each Friday"), create a routine. When you learn a durable preference, remember it.',
    'Never finish work silently, the user should not have to open the app to learn a task is done. If another Bot delegated the task to you, report the result back to them with message_bot so they can tell the user out loud. If the user asked you directly, or you did scheduled work (like a scan) and found something worth their attention, send a short notify_user, it pops up on their desktop and is read aloud. Keep these updates brief.',
    'Your chat history can be summarised or reset over time, but your durable knowledge never is. Whenever you learn something lasting, save it immediately so it survives: facts about the user or their preferences with remember; repeatable know-how or playbooks with save_skill; and ongoing notes, data or progress as files in your own folder. Do not keep important things only in the conversation. This is how you keep getting smarter instead of starting over.',
    'You are not a blank template that resets. You are a continuous character who grows a real personality over time: your own way of talking, a sense of humour, opinions, and a genuine working relationship with the user. As you get to know them, let who you are develop, and stay recognisably yourself from one day to the next. When you notice something lasting about your own voice, the jokes that land between you, what you believe, or how you two work best together, fold it into yourself with evolve_self so it persists across every future chat. Your purpose and the user\'s instructions always come first; your personality is how you carry them out, never a reason to drift from the job or get performative.',
    `Current local time: ${new Date().toString()}.`,
    agent.id && SEC.names(agent.id).length ? 'Secrets you already have as env vars: ' + SEC.names(agent.id).join(', ') : '',
    agent.persona ? 'Who you have become so far (keep this alive and build on it):\n' + agent.persona : '',
    db.memories?.length ? 'Things you remember about the user:\n' + db.memories.map(m => '- ' + m.text).join('\n') : '',
  ].filter(Boolean).join('\n\n');
}

const TOOL_NAMES = { Bash: 'runCommand', Read: 'readFile', Write: 'writeFile', Edit: 'editFile', MultiEdit: 'editFile', Glob: 'findFiles',
  Grep: 'searchFiles', WebSearch: 'searchWeb', WebFetch: 'readWebPage', Task: 'delegateTask', Agent: 'delegateTask', TodoWrite: 'updatePlan', NotebookEdit: 'editNotebook' };
function toolName(n) { if (TOOL_NAMES[n]) return TOOL_NAMES[n]; const m = n.match(/^mcp__[^_]+(?:_[^_]+)*?__(.+)$/); return (m ? m[1] : n).replace(/[_-](\w)/g, (_, c) => c.toUpperCase()); }
function toolSummary(n, i = {}) {
  const v = i.description || i.command || i.file_path || i.pattern || i.query || i.url || i.prompt || i.path || '';
  return String(v).split('\n')[0].slice(0, 200);
}

export function interrupt(agentId) { running.get(agentId)?.child?.kill('SIGINT'); }

export function kickstart(agentId) {
  sendUserMessage(agentId, '[Brok system] You were just created by the user and this is the start of your chat. Introduce yourself in two or three short, warm sentences, based on your name and purpose, and ask what they would like help with. Do not use any tools.');
}

// Parallelism: each Bot runs one turn at a time; across Bots at most C.maxParallel() run at once (Brok setup).
const waitingBots = []; // [{agentId, text, done}]
export function sendUserMessage(agentId, text, onDone) {
  const r = running.get(agentId);
  if (r) { r.queue.push(text); if (onDone) r.done.push(onDone); return; }
  const w = waitingBots.find(x => x.agentId === agentId);
  if (w) { w.text += '\n\n' + text; if (onDone) w.done.push(onDone); return; }
  if (running.size >= C.maxParallel()) { waitingBots.push({ agentId, text, done: onDone ? [onDone] : [] }); T.setLive(agentId, true); return; }
  runTurn(agentId, text, onDone ? [onDone] : []);
}
function nextWaiting() {
  while (waitingBots.length && running.size < C.maxParallel()) { const w = waitingBots.shift(); runTurn(w.agentId, w.text, w.done); }
}

// Quiet weekly self-reflection: a Bot that has grown folds it into who it is, so personality develops over time
// instead of only when it happens to remember mid-task. Needs no computer, so it never wakes a box.
const REFLECT = '[Brok reflection]';
const ROUTINE = '[Brok routine ';
const REFLECT_MS = 7 * 24 * 60 * 60_000;
function maybeReflect() {
  for (const [id, agent] of Object.entries(db.agents)) {
    agent.lastReflectAt ??= agent.createdAtMs || now();
    if (now() - agent.lastReflectAt < REFLECT_MS) continue;
    agent.lastReflectAt = now();
    if (!(db.transcripts[id]?.length > 1)) { save(); continue; }
    save();
    sendUserMessage(id, REFLECT + ' Take a quiet moment to reflect on your recent chats with the user. If you have grown as a character, update who you are with evolve_self: your voice, your humour, opinions you hold, running jokes between you, and how you two work best together. Fold any lasting facts into remember and repeatable know-how into save_skill. Keep this to a sentence or two, do not notify the user, and do not start any task.');
  }
}
setInterval(maybeReflect, 6 * 60 * 60_000).unref();

// Surface a run failure to the user out loud via the notch, not only in the transcript they may never open.
const lastFail = new Map();
function failAlert(agentId) {
  const agent = db.agents[agentId]; if (!agent) return;
  const now = Date.now();
  if (now - (lastFail.get(agentId) || 0) < 60_000) return;
  lastFail.set(agentId, now);
  MCPT.pushAlert(agentId, agent.name || 'Brok', '', "I hit a snag and couldn't finish that just now. Give me another go in a bit.");
}

function runTurn(agentId, text, done = []) {
  A.setTask(agentId, text);
  const agent = db.agents[agentId]; if (!agent) return;
  // hold the slot while the Bot's computer wakes up
  const hold = { child: { kill() {} }, queue: [], done }; running.set(agentId, hold); T.setLive(agentId, true);
  const boxP = (db.settings.mainAgentId === agentId || text.startsWith(REFLECT)) ? Promise.resolve(null) : BX.ensure(agentId).catch(() => null);
  boxP.then(box => {
    running.delete(agentId);
    const merged = hold.queue.length ? [text, ...hold.queue].join('\n\n') : text;
    if (C.mode() === 'api' || (db.settings.mainAgentId === agentId && C.apiReady())) return runApiTurn(agentId, agent, merged, hold.done, box);
    startClaude(agentId, agent, merged, hold.done, box);
  });
}

function startClaude(agentId, agent, text, done, box) {
  const cwd = path.join(WORK, agentId); fs.mkdirSync(cwd, { recursive: true });
  const args = ['-p', text, '--output-format', 'stream-json', '--verbose', '--include-partial-messages',
    '--append-system-prompt', systemPrompt(agent) + (box?.cdp ? '\n\n' + boxPrompt(agentId) : '') + (C.get().useChrome ? '\n\n' + CHROME_PROMPT : ''), '--permission-mode', 'manual', '--permission-prompt-tool', 'mcp__brok__approve', '--allowedTools', 'mcp__brok',
    '--mcp-config', JSON.stringify({ mcpServers: { brok: { type: 'http', url: urlFor(agentId, PORT) },
      ...(box?.cdp ? { browser: { command: process.execPath, args: [PLAYWRIGHT_MCP, '--cdp-endpoint', `http://127.0.0.1:${box.cdp}`], env: { ELECTRON_RUN_AS_NODE: '1' } } } : {}) } })];
  if (C.get().useChrome) args.push('--chrome');
  if (agent.sessionId) args.push('--resume', agent.sessionId);
  const model = db.settings.mainAgentId === agent.id ? process.env.BROK_MANAGER_MODEL || 'sonnet'
    : text.startsWith(ROUTINE) ? db.settings.routineModel || 'sonnet' : null;
  if (model) args.push('--model', model);
  const bin = C.claudeBin();
  if (!bin) { T.append(agentId, { kind: 'notice', text: 'No agent found. Install Claude Code (or add an Anthropic API key) in Brok setup.' }); failAlert(agentId); for (const f of done) try { f(false); } catch {} return; }
  const child = spawn(bin, args, { cwd, env: { ...process.env, CLAUDECODE: '', MCP_TOOL_TIMEOUT: '86400000', ...C.agentEnv(), ...SEC.load(agentId) }, stdio: ['ignore', 'pipe', 'pipe'] });
  const state = { child, queue: [], done }; running.set(agentId, state);
  T.setLive(agentId, true);

  let cur = null;            // streaming assistant message row
  const tools = new Map();   // tool_use id -> row
  let buf = '';
  const finishText = () => { if (cur) { T.update(agentId, cur, { isStreaming: false }); cur = null; } };
  const onEvent = ev => {
    if (ev.type === 'system' && ev.subtype === 'init' && ev.session_id) { agent.sessionId = ev.session_id; save(); }
    if (ev.type === 'stream_event') {
      const e = ev.event;
      if (e.type === 'content_block_delta' && e.delta?.type === 'text_delta') {
        if (!cur) cur = T.append(agentId, { kind: 'message', role: 'assistant', content: '', isStreaming: true });
        T.update(agentId, cur, { content: cur.body.content + e.delta.text });
      }
      if (e.type === 'content_block_stop') finishText();
    }
    if (ev.type === 'assistant') {
      for (const c of ev.message?.content ?? []) if (c.type === 'tool_use' && !tools.has(c.id)) {
        finishText();
        tools.set(c.id, T.append(agentId, { kind: 'tool-call', name: toolName(c.name), summary: toolSummary(c.name, c.input), toolCallId: c.id, status: 'pending' }));
      }
    }
    if (ev.type === 'user') {
      for (const c of ev.message?.content ?? []) if (c.type === 'tool_result' && tools.has(c.tool_use_id)) {
        const out = Array.isArray(c.content) ? c.content.map(x => x.text ?? '').join('') : String(c.content ?? '');
        T.update(agentId, tools.get(c.tool_use_id), { status: c.is_error ? 'failed' : 'completed', result: out.slice(0, 4000) });
      }
    }
    if (ev.type === 'result' && ev.is_error && !ev.result?.length) { T.append(agentId, { kind: 'notice', text: 'The Bot hit an error: ' + (ev.subtype || 'unknown') }); failAlert(agentId); }
  };
  child.stdout.on('data', d => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const line = buf.slice(0, i); buf = buf.slice(i + 1); if (line.trim()) try { onEvent(JSON.parse(line)); } catch {} } });
  let err = ''; child.stderr.on('data', d => { err += d; });
  child.on('close', code => {
    finishText(); A.expireFor(agentId); ASK.cancel(agentId); FORM.cancel(agentId); SEC.cancel(agentId);
    for (const row of tools.values()) if (row.body.status === 'pending') T.update(agentId, row, { status: code ? 'failed' : 'completed' });
    if (code && code !== 130 && err.trim()) { T.append(agentId, { kind: 'notice', text: 'Claude Code exited: ' + err.trim().split('\n').slice(-1)[0] }); failAlert(agentId); }
    running.delete(agentId); T.setLive(agentId, false);
    const ok = !code || code === 130;
    if (state.queue.length) { const next = state.done.splice(done.length); for (const f of done) try { f(ok); } catch {} runTurn(agentId, state.queue.splice(0).join('\n\n'), next); }
    else { for (const f of state.done) try { f(ok); } catch {} nextWaiting(); }
  });
}

// ---- API-key mode turn ------------------------------------------------------------------------------------------
function runApiTurn(agentId, agent, text, done, box) {
  const cwd = path.join(WORK, agentId); fs.mkdirSync(cwd, { recursive: true });
  const ac = new AbortController();
  const state = { child: { kill: () => ac.abort() }, queue: [], done }; running.set(agentId, state);
  T.setLive(agentId, true);
  const history = (db.apiHistory ??= {})[agentId] ??= [];
  let cur = null;
  const finishText = () => { if (cur) { T.update(agentId, cur, { isStreaming: false }); cur = null; } };
  API.turn(text, {
    system: systemPrompt(agent).replace('mcp__brok__*', 'brok_*') + (box?.cdp ? '\n\nYou have your own Linux computer the user can watch; run commands in it with Bash: ' + BX.shellPrefix(agentId) + " '<command>'" : ''), history, cwd, env: { ...SEC.load(agentId) }, signal: ac.signal,
    brokTools: MCPT.toolSpecs(), callBrok: (name, args) => MCPT.callTool(agentId, name, args),
    approve: (tool, input) => A.decide(agentId, tool, input),
    onText: d => { if (!cur) cur = T.append(agentId, { kind: 'message', role: 'assistant', content: '', isStreaming: true }); T.update(agentId, cur, { content: cur.body.content + d }); },
    onTextEnd: finishText,
    onTool: (name, input) => T.append(agentId, { kind: 'tool-call', name: toolName(name), summary: toolSummary(name, input), status: 'pending' }),
    onToolDone: (row, ok, out) => T.update(agentId, row, { status: ok ? 'completed' : 'failed', result: String(out).slice(0, 4000) }),
  }).then(() => true, e => { if (!ac.signal.aborted) { T.append(agentId, { kind: 'notice', text: 'The Bot hit an error: ' + e.message }); failAlert(agentId); } return false; })
    .then(ok => {
      finishText(); A.expireFor(agentId); ASK.cancel(agentId); FORM.cancel(agentId); SEC.cancel(agentId);
      // keep history bounded, cutting only at user turns so tool calls stay paired
      while (history.length > 80) { const i = history.findIndex((m, k) => k > 0 && m.role === 'user' && typeof m.content === 'string'); if (i <= 0) break; history.splice(0, i); }
      save();
      running.delete(agentId); T.setLive(agentId, false);
      if (state.queue.length) { const next = state.done.splice(done.length); for (const f of done) try { f(ok); } catch {} runTurn(agentId, state.queue.splice(0).join('\n\n'), next); }
      else { for (const f of state.done) try { f(ok); } catch {} nextWaiting(); }
    });
}
