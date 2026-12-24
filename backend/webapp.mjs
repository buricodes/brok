import { OPS as BOTFILE } from './botfile.mjs';
import { OPS as ASKAGAIN } from './askagain.mjs';
import { OPS as ROUTINES } from './routineops.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';

import { call, PORT } from './rpc.mjs';
import { db, now, save } from './store.mjs';
import * as Transcript from './transcript.mjs';
import * as Files from './files.mjs';
import * as Handoff from './handoff.mjs';
import * as Attention from './attention.mjs';
import * as Inbox from './inbox.mjs';
import * as Platform from './platform.mjs';
import * as Control from './control.mjs';
import * as Later from './later.mjs';
import * as Links from './links.mjs';
import { OPS as SETTINGS } from './settingsops.mjs';
import { OPS as AUDIO } from './audio.mjs';
import * as MeetingOps from './meetops.mjs';
import { OPS as WELCOME } from './welcome.mjs';
import { OPS as HELPERS } from './helpers/index.mjs';
import { OPS as APPS } from './apps.mjs';
import { OPS as SIGNINS } from './signins.mjs';
import { OPS as GFILES } from './gfiles.mjs';
import { OPS as WATCH, pictureFile } from './watch.mjs';
import * as Pages from './pages.mjs';
import { OPS as SAVINGS } from './savings.mjs';
import { OPS as TRICKS } from './tricks.mjs';
import { audioFile } from './meetings.mjs';
import { OPS as RULES } from './rules.mjs';
import { OPS as MAIL } from './mailcards.mjs';
import { OPS as X_POSTS } from './x/index.mjs';
import { OPS as FILMS, serveFrame } from './film/index.mjs';
import { OPS as LIBRARY } from './library.mjs';
import { OPS as SKILLS } from './skills.mjs';
import * as Looks from './looks.mjs';

const big = (k, v) => (typeof v === 'bigint' ? Number(v) : v);
const send = (res, o, s = 200) => {
  res.writeHead(s, { 'content-type': 'application/json' });
  res.end(JSON.stringify(o ?? {}, big));
};
const page = (res, f, type) => {
  res.writeHead(200, { 'content-type': type, 'cache-control': 'no-store' });
  res.end(fs.readFileSync(new URL(f, import.meta.url)));
};

const agentOut = a => ({
  films: a.films || 'auto',
  xOn: a.xPosting,
  xMe: a.xHandle || '',
  xLong: !!a.xLong,
  paused: Control.isPaused(a.id),
  hidden: !!a.hidden && a.id !== db.settings.mainAgentId,
  id: a.id,
  name: a.name,
  purpose: a.purpose || a.title || '',
  description: a.description || '',
  color: a.faceColor || a.avatarColor || '',
  shape: a.avatarShape || '',
  avatarUrl: a.avatarUrl || '',
  room: a.kind === 2,
  members: a.memberAgentIds || [],
  createdAt: a.createdAtMs,
  last: (db.transcripts[a.id] ?? []).at(-1)?.body?.timestampMs || a.createdAtMs,
});
const rowOut = r => ({ seq: r.seq, u: r.updatedSeq, id: r.entryId, b: r.body });
const handoffs = () =>
  Object.fromEntries(
    Object.keys(db.agents)
      .map(id => [id, Handoff.current(id)])
      .filter(([, h]) => h),
  );

function state() {
  call('BotService/EnsureDefaultMainAgent');
  return {
    main: db.settings.mainAgentId,
    agents: Object.values(db.agents).map(agentOut),
    live: Transcript.liveIds(),
    handoffs: handoffs(),
    needs: Attention.listPending().length,
    unread: Inbox.unread(),
    name: db.settings.firstName || '',
  };
}

const SKIP = new Set(['node_modules', '.git', '.claude', '.cache', '__pycache__']);
function botFiles(agentId) {
  const root = path.join(Platform.DATA, 'bots', String(agentId || '').replace(/[^\w-]/g, ''));
  const out = [];
  const walk = (dir, depth) => {
    let list = [];
    try {
      list = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const d of list) {
      if (d.name.startsWith('.') || SKIP.has(d.name)) continue;
      const abs = path.join(dir, d.name);
      if (d.isDirectory()) {
        if (depth < 3) walk(abs, depth + 1);
        continue;
      }
      try {
        const st = fs.statSync(abs);
        out.push({
          path: abs,
          name: path.relative(root, abs),
          size: st.size,
          at: st.mtimeMs,
          image: /\.(png|jpe?g|gif|webp)$/i.test(d.name),
        });
      } catch {}
    }
  };
  walk(root, 0);
  return { files: out.sort((a, b) => b.at - a.at).slice(0, 120) };
}

const ALLOWED = [
  Files.UPLOADS,
  path.join(os.homedir(), 'Brok'),
  path.join(Platform.DATA, 'bots'),
  path.join(os.homedir(), 'Downloads'),
];
function serveFile(req, res, p) {
  const abs = path.resolve(p || '');
  if (!ALLOWED.some(d => abs.startsWith(d + path.sep)) || !fs.existsSync(abs) || !fs.statSync(abs).isFile()) {
    res.writeHead(404);
    return res.end();
  }
  Files.stream(req, res, abs, { 'cache-control': 'private, max-age=3600' });
}

function serveMeeting(req, res, id) {
  const f = /^meet_\w+$/.test(id || '') && audioFile(id);
  if (!f) {
    res.writeHead(404);
    return res.end();
  }
  Files.stream(req, res, f, { 'cache-control': 'no-store' });
}

function events(req, res) {
  res.writeHead(200, {
    'content-type': 'text/event-stream',
    'cache-control': 'no-store',
    connection: 'keep-alive',
  });
  const out = (ev, data) => res.write(`event: ${ev}\ndata: ${JSON.stringify(data, big)}\n\n`);
  out('hello', { at: now() });
  const offs = [
    Transcript.onRows((agentId, rows) => out('rows', { agentId, rows: rows.map(rowOut) })),
    Transcript.onLive(agentId =>
      out('live', { agentId, running: Transcript.isLive(agentId), handoff: Handoff.current(agentId) }),
    ),
    Transcript.onRoster(agentId =>
      out('roster', { agentId, agent: db.agents[agentId] ? agentOut(db.agents[agentId]) : null }),
    ),
    Transcript.onStateChanged((agentId, families) => out('state', { agentId, families })),
    MeetingOps.onChange(() => out('meeting', MeetingOps.liveNews())),
  ];
  const hb = setInterval(
    () => out('ping', { needs: Attention.listPending().length, unread: Inbox.unread() }),
    15000,
  );
  req.on('close', () => {
    offs.forEach(f => f());
    clearInterval(hb);
  });
}

const uploads = new Map();
function findFile(raw, agentId) {
  const home = os.homedir();
  const rel = String(raw || '')
    .trim()
    .replace(/^[`'"]+|[`'":,.]+$/g, '')
    .replace(/^~(?=\/)/, home);
  const ok = abs =>
    abs.startsWith(home + path.sep) ||
    abs === home ||
    abs.startsWith('/tmp/') ||
    abs.startsWith('/Volumes/') ||
    abs.startsWith('/private/');
  const lib = path.join(home, 'Brok', 'library');
  const roots = path.isAbsolute(rel)
    ? ['']
    : [
        agentId && path.join(Platform.DATA, 'bots', String(agentId).replace(/[^\w-]/g, '')),
        lib,
        path.join(home, 'Brok'),
        home,
      ].filter(Boolean);
  try {
    for (const d of fs.readdirSync(lib, { withFileTypes: true }))
      if (d.isDirectory()) roots.push(path.join(lib, d.name));
  } catch {}
  for (const r of roots) {
    const abs = path.resolve(r || '/', rel);
    if (ok(abs) && fs.existsSync(abs)) return abs;
  }
  const base = path.basename(rel);
  if (base && !path.isAbsolute(rel))
    for (const r of [
      agentId && path.join(Platform.DATA, 'bots', String(agentId).replace(/[^\w-]/g, '')),
      lib,
    ].filter(Boolean)) {
      const hit = search(r, base, 4);
      if (hit) return hit;
    }
  throw new Error('Could not find that file');
}
function search(dir, name, depth) {
  let ents;
  try {
    ents = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return null;
  }
  for (const e of ents) if (e.name === name) return path.join(dir, e.name);
  if (depth > 0)
    for (const e of ents)
      if (e.isDirectory() && !e.name.startsWith('.') && e.name !== 'node_modules') {
        const h = search(path.join(dir, e.name), name, depth - 1);
        if (h) return h;
      }
  return null;
}

const SCRIPT_OR_STYLE = /^\/brok\/((?:window\/)?[a-z]+\.(js|css))$/;
export const isPageFile = path => SCRIPT_OR_STYLE.test(path);
function sendPageFile(res, path) {
  const [, file, kind] = SCRIPT_OR_STYLE.exec(path);
  if (!fs.existsSync(new URL(file, import.meta.url))) return false;
  page(res, `./${file}`, `text/${kind === 'css' ? 'css' : 'javascript'}; charset=utf-8`);
  return true;
}

const OPS = {
  ...SETTINGS,
  ...AUDIO,
  ...MeetingOps.OPS,
  ...WELCOME,
  ...HELPERS,
  ...APPS,
  ...SIGNINS,
  ...GFILES,
  ...WATCH,
  ...Pages.OPS,
  ...Later.OPS,
  ...Links.OPS,
  ...SAVINGS,
  ...TRICKS,
  ...RULES,
  ...MAIL,
  ...X_POSTS,
  ...FILMS,
  ...LIBRARY,
  ...SKILLS,
  ...ROUTINES,
  ...ASKAGAIN,
  ...BOTFILE,
  background: async x => ({ items: (await import('./background.mjs')).list(String(x.agentId || '')) }),
  'background-add': async x => ({
    items: (await import('./background.mjs')).add(String(x.agentId || ''), {
      text: x.text,
      path: x.path,
      name: x.name,
    }),
  }),
  'background-remove': async x => ({
    items: (await import('./background.mjs')).remove(String(x.agentId || ''), String(x.id || '')),
  }),
  'skill-files': async x => ({ skills: (await import('./skills.mjs')).overview(String(x.agentId || '')) }),
  'skill-rollback': async x =>
    (await import('./skills.mjs')).rollback(String(x.agentId || ''), String(x.id || '')),
  followups: async x => ({
    replies: await (await import('./followups.mjs')).forRow(String(x.agentId || ''), String(x.rowId || '')),
  }),
  grab: async () => {
    const { mascotPost } = await import('./mascotlink.mjs');
    const r = await mascotPost('/grab', {}, { timeoutMs: 120_000 }).catch(() => null);
    if (!r) return { error: 'The notch app is not running.' };
    return r.json();
  },
  point: async () => {
    const { mascotPost } = await import('./mascotlink.mjs');
    const r = await mascotPost('/pick', {}, { timeoutMs: 60_000 }).catch(() => null);
    if (!r) return { error: 'The notch app is not running.' };
    return r.json();
  },
  send: async x =>
    !x.attachments?.length && (await import('./approvals.mjs')).answered(x.agentId, x.text)
      ? { ok: true }
      : call('BotService/SendUserMessage', {
          agentId: x.agentId,
          text: String(x.text || ''),
          messageId: x.messageId || crypto.randomUUID(),
          sentAtMs: now(),
          attachmentPaths: (x.attachments || []).map(a => a.path),
          attachmentNames: (x.attachments || []).map(a => a.name),
          sendPage: x.taskId ? 1 : 0,
          taskId: x.taskId || '',
        }),
  retry: async x => {
    const Engine = await import('./engine.mjs');
    const id = String(x.agentId || '');
    if (!db.agents[id] || Engine.runningIds().includes(id)) return { error: 'It is already working' };
    return Later.resend(
      id,
      'Your last attempt stopped because of a technical error. The user pressed Try again.',
    );
  },
  interrupt: x => call('BotService/InterruptAgentRun', { agentId: x.agentId }),
  'stop-step': async x => (await import('./engine.mjs')).stopStep(String(x.agentId || '')),
  live: async x => (await import('./engine.mjs')).liveReading(String(x.agentId || '')),
  fresh: x => call('BotService/StartFreshConversation', { agentId: x.agentId }),
  'rule-keep': async x => (await import('./approvals.mjs')).keepRule(x),
  'rule-drop': async x => (await import('./approvals.mjs')).dropRule(x),
  'bot-hide': x => {
    const a = db.agents[x.id];
    if (!a) throw new Error('No such Bot');
    if (x.id === db.settings.mainAgentId)
      throw new Error('Brok stays in the list so you can always reach it');
    a.hidden = !!x.hidden;
    save();
    Transcript.emitRoster(x.id, 2);
  },
  'box-plan': async x => (await import('./box.mjs')).plan(String(x.agentId || '')),
  'box-renew': async x => {
    const id = String(x.agentId || '');
    if (Transcript.isLive(id))
      throw new Error(
        `${db.agents[id]?.name || 'This Bot'} is working. Stop the job first, then start fresh.`,
      );
    const BotComputer = await import('./box.mjs');
    await BotComputer.renew(id, {
      alone: !!x.alone,
      onStep: step => Transcript.emitStateChanged(id, ['box:' + step]),
    });
    (await import('./engine.mjs')).tellQuietly(
      id,
      'the user gave you a fresh computer. Open pages, downloads and programs you had put on it are gone, and you may have to sign in to some sites again. Your own folder, memories, skills and the Library are as before.',
    );
  },
  approve: x =>
    call('BotService/ResolveAutoReviewApproval', {
      requestId: x.requestId,
      groupRequestIds: (x.also || []).map(String).slice(0, 50),
      resolution: Number(x.resolution) || 1,
    }),
  widget: x =>
    call('BotService/RespondWidget', { agentId: x.agentId, entryId: x.entryId, value: String(x.value) }),
  'widget-dismiss': x => call('BotService/DismissWidget', { agentId: x.agentId, entryId: x.entryId }),
  form: x =>
    call('BotService/SubmitUserForm', { agentId: x.agentId, entryId: x.entryId, values: x.values || {} }),
  'form-dismiss': x =>
    call('BotService/DismissUserForm', { agentId: x.agentId, entryId: x.entryId, mode: x.escalate ? 2 : 1 }),
  secret: x => call('BotService/SubmitSecret', { entryId: x.entryId, value: String(x.value || '') }),
  'draft-send': x =>
    call('BotService/SendDraft', { agentId: x.agentId, entryId: x.entryId, imessage: x.imessage || {} }),
  'draft-discard': x => call('BotService/DiscardDraft', { agentId: x.agentId, entryId: x.entryId }),
  'handoff-end': x =>
    call('BotService/EndBoxHandoff', {
      agentId: x.agentId,
      requestId: x.requestId,
      trigger: x.dismiss ? 3 : 1,
    }),
  'bot-create': x =>
    call('BotService/CreateAgent', {
      name: String(x.name || 'Bot').slice(0, 40),
      purpose: x.purpose || '',
      title: x.purpose || '',
      description: x.description || '',
      avatarShape: x.shape || 'pebble',
      avatarColor: x.color || 'blue',
      kickstartRequested: true,
    }),
  'bot-update': x => {
    const a = db.agents[x.id];
    if (a && x.color) {
      a.faceColor = x.color;
    }
    return call('BotService/UpdateAgent', {
      id: x.id,
      name: x.name,
      title: x.purpose,
      description: x.description,
      avatarShape: x.shape,
      partialUpdate: true,
      ...(x.avatarDataUrl ? { avatarChange: { case: 'avatarDataUrl', value: x.avatarDataUrl } } : {}),
    });
  },
  'bot-delete': x => {
    const r = call('BotService/DeleteAgent', { id: x.id });
    Transcript.emitRoster(x.id, 3);
    return r;
  },
  'room-create': x =>
    call('BotService/CreateRoom', { name: x.name || 'Room', memberAgentIds: x.members || [] }),
  'set-main': x => call('BotService/SetMainAgent', { agentId: x.agentId }),
  search: x =>
    call('BotService/SearchTranscripts', {
      query: String(x.q || ''),
      agentId: x.agentId || '',
      limit: 40,
      target: 0,
    }),
  'dictate-polish': async x =>
    (await import('./polish.mjs')).polish({
      text: x.text,
      app: 'Brok',
      title: `Chat with ${db.agents[x.agentId]?.name || 'a Bot'}`,
      before: x.before,
      agentId: x.agentId,
    }),
  'dictate-language': async x => (await import('./speakin.mjs')).hear({ said: x.said }),
  'dictate-learn': async x => ({ learned: (await import('./vocab.mjs')).learn(x.heard, x.sent) }),
  transcribe: x =>
    call('AiService/TranscribeAudio', {
      audio: Buffer.from(x.audio || '', 'base64'),
      mimeType: x.mime || 'audio/webm',
      language: '',
    }),
  speak: async x => {
    const r = await call('AiService/TextToSpeech', { text: String(x.text || ''), voiceId: x.voiceId || '' });
    return { mime: r.mimeType || 'audio/mpeg', audio: Buffer.from(r.audio || []).toString('base64') };
  },
  'box-hold': async x => {
    (await import('./box.mjs')).hold(x.agentId);
    return {};
  },
  box: async x => (await import('./box.mjs')).status(x.agentId, !!x.wake),
  'bot-files': x => botFiles(x.agentId),
  remember: async x => ({
    text: (await import('./memory.mjs')).propose(
      String(x.agentId || ''),
      String(x.text || '').slice(0, 600),
      true,
    ),
  }),
  'task-add': async x => {
    const text = String(x.text || '').trim();
    if (!text || !db.agents[x.agentId]) throw new Error('Nothing to add');
    const name = text
      .split('\n')[0]
      .replace(/[*_#>`]/g, '')
      .trim();
    return {
      task: (await import('./tasks.mjs')).upsert(x.agentId, {
        name: name.length > 90 ? name.slice(0, 89).trimEnd() + '…' : name,
        description: text === name ? '' : text,
      }).id,
    };
  },
  'bot-pause': x => {
    if (!db.agents[x.id]) throw new Error('No such Bot');
    if (x.id === db.settings.mainAgentId) throw new Error('Brok stays on so you can talk to it');
    if (!x.paused && Control.pausedAll())
      throw new Error('Every Bot is paused. Resume them in Settings, Bots.');
    const text = x.paused ? Control.pause(x.id) : Control.resume(x.id);
    Transcript.emitRoster(x.id, 2);
    return { text };
  },
  'save-drawing': x => {
    const data = Buffer.from(String(x.data || ''), 'base64');
    if (data.length > 40e6 || data.subarray(0, 8).toString('latin1') !== '\x89PNG\r\n\x1a\n')
      throw new Error('That is not a picture');
    const dir = path.join(os.homedir(), 'Downloads');
    fs.mkdirSync(dir, { recursive: true });
    for (let i = 1; ; i++) {
      const f = path.join(dir, `Brok drawing${i > 1 ? ' ' + i : ''}.png`);
      try {
        fs.writeFileSync(f, data, { flag: 'wx' });
        return { path: f };
      } catch (e) {
        if (e.code !== 'EEXIST') throw e;
      }
    }
  },
  trash: x => {
    if (!path.isAbsolute(String(x.path || ''))) throw new Error('Could not find that file');
    const abs = findFile(x.path, x.agentId);
    if (!fs.statSync(abs).isFile()) throw new Error('Only files can go to the Trash from here');
    Platform.trash(abs);
    return { path: abs };
  },
  folder: x => Files.folder(String(x.path || '')),
  'upload-begin': x => {
    const r = Files.begin(
      { agentId: x.agentId, fileName: x.name, sizeBytes: x.size },
      `http://127.0.0.1:${PORT}`,
    );
    uploads.set(r.uploadToken, now());
    return { token: r.uploadToken, url: r.put.url };
  },
  'upload-done': x => {
    if (!uploads.delete(x.token)) throw new Error('Upload expired');
    const r = Files.complete(x.token);
    if (!r.alias) throw new Error('Upload failed');
    return { path: r.alias, name: r.fileName, type: r.contentType };
  },
  tasks: x => call('BotService/ListAgentTasks', { agentId: x.agentId, includeRecentlyDone: true }),
  overview: async () => {
    const Routines = await import('./routines.mjs');
    const Tasks = await import('./tasks.mjs');
    const tasks = [];
    const routines = [];
    for (const a of Object.values(db.agents)) {
      if (a.kind === 2) continue;
      for (const t of Tasks.wireList(a.id, true).tasks) tasks.push({ ...t, agentId: a.id });
      for (const r of Routines.forAgent(a.id))
        routines.push({
          ...Routines.routineWire(r),
          agentId: a.id,
          enabled: r.isEnabled,
          schedule: r.schedule,
          lastRun: r.runs?.at(-1) || null,
          look: Routines.look(r),
        });
    }
    return { tasks, routines };
  },
  model: async x => {
    const Models = await import('./models.mjs');
    const a = db.agents[x.agentId];
    if (!a) throw new Error('No such Bot');
    if (x.model) await Models.choose(a.id, { ...Models.quick(a.id), model: x.model });
    return {
      brain: Models.describe(Models.choiceOf(a.id)),
      names: Models.NAMES,
      quick: Models.quickModel(a.id),
      main: a.id === db.settings.mainAgentId,
    };
  },
  board: async () => {
    const Routines = await import('./routines.mjs');
    const Jobs = await import('./jobs.mjs');
    const list = Object.values(db.routines || {});
    const week = now() + 7 * 864e5;
    const soon = list
      .filter(r => r.isEnabled && db.agents[r.agentId])
      .map(r => ({
        id: r.id,
        name: r.name,
        agentId: r.agentId,
        at: Routines.nextRun(r.schedule) || 0,
        morning: r.schedule === Routines.MORNING,
      }))
      .filter(r => r.morning || (r.at && r.at < week))
      .sort((a, b) => (a.at || week) - (b.at || week))
      .slice(0, 5);
    return { ...Jobs.board({ routines: list, takeover: id => Handoff.current(id) }), soon };
  },
  'task-hand': async x => (await import('./jobs.mjs')).hand(String(x.agentId || ''), x.text),
  'task-move': async x => (await import('./jobs.mjs')).move(String(x.do || ''), x),
  'task-done': x => call('BotService/MarkAgentTaskDone', { agentId: x.agentId, taskId: x.taskId }),
  routines: x => call('BotService/ListAgentRoutines', { agentId: x.agentId }),
  'routine-toggle': x => call('BotService/SetAgentRoutineEnabled', { automationId: x.id, isEnabled: !!x.on }),
  'routine-run': x => call('BotService/RunAgentAutomationNow', { automationId: x.id }),
  skills: x => call('BotService/ListAgentSkills', { agentId: x.agentId }),
  memories: () => call('BotService/ListUserBotMemories', {}),
  reveal: x => {
    const abs = findFile(x.path, x.agentId);
    if (x.open) Platform.open(abs);
    else Platform.reveal(abs);
    return { ok: true, path: abs };
  },
  account: async () => {
    const Accounts = await import('./accounts.mjs');
    await Accounts.list().catch(() => {});
    await Accounts.usage().catch(() => {});
    return Accounts.menuStatus();
  },
  profile: x => {
    if (x.firstName !== undefined) {
      db.settings.firstName = String(x.firstName).slice(0, 40);
    }
    return { name: db.settings.firstName || '' };
  },
};

export async function route(req, res, p, input, isPost) {
  try {
    if (p === '/brok/app') {
      res.setHeader(
        'content-security-policy',
        `frame-src http://127.0.0.1:*/vnc.html ${['day-page', 'brain-page', 'inbox-page', 'setup', 'app/page-frame'].map(x => `http://${req.headers.host}/brok/${x}`).join(' ')}`,
      );
      return page(res, './app.html', 'text/html; charset=utf-8');
    }
    if (isPageFile(p) && sendPageFile(res, p)) return;
    const u = new URL(req.url, 'http://x');
    if (p === '/brok/app/notch-picture') return page(res, './notch.webp', 'image/webp');
    if (p === '/brok/app/state') return send(res, state());
    if (p === '/brok/app/events') return events(req, res);
    if (p === '/brok/app/meeting-audio')
      return serveMeeting(req, res, new URL(req.url, 'http://x').searchParams.get('id'));
    if (p === '/brok/app/watch-picture') {
      const f = pictureFile(u.searchParams.get('id'));
      if (!f) return send(res, { error: 'not found' }, 404);
      res.writeHead(200, { 'content-type': 'image/jpeg', 'cache-control': 'private, max-age=86400' });
      return fs.createReadStream(f).pipe(res);
    }
    if (p === '/brok/app/link-picture') return Links.serve(res, u.searchParams.get('k'));
    if (p === '/brok/app/film-live') return serveFrame(res, u.searchParams.get('agent'));
    if (p === '/brok/app/page-frame') return Pages.serve(req, res, u);
    if (p === '/brok/app/page-look') return Pages.look(res, u.searchParams.get('id'));
    if (p.startsWith('/brok/app/page-image/'))
      return Pages.image(res, p.slice('/brok/app/page-image/'.length));
    if (p === '/brok/app/look') {
      let abs = '';
      try {
        abs = fs.realpathSync(path.resolve(u.searchParams.get('path') || ''));
      } catch {}
      const f =
        abs &&
        ALLOWED.some(d => {
          try {
            return abs.startsWith(fs.realpathSync(d) + path.sep);
          } catch {
            return false;
          }
        }) &&
        fs.statSync(abs).isFile()
          ? await Looks.of(abs)
          : null;
      if (!f) return send(res, { error: 'not found' }, 404);
      res.writeHead(200, { 'content-type': 'image/jpeg', 'cache-control': 'private, max-age=86400' });
      return fs.createReadStream(f).pipe(res);
    }
    if (p === '/brok/app/box-picture') {
      const b = await (await import('./box.mjs')).picture(String(u.searchParams.get('agent') || ''));
      if (!b) return send(res, { error: 'not found' }, 404);
      res.writeHead(200, { 'content-type': 'image/jpeg', 'cache-control': 'no-store' });
      return res.end(b);
    }
    if (p === '/brok/app/file') return serveFile(req, res, u.searchParams.get('path'));
    if (p === '/brok/app/rows') {
      const id = u.searchParams.get('agent');
      const before = Number(u.searchParams.get('before') || 0);
      const limit = Math.min(400, Number(u.searchParams.get('limit') || 120));
      const all = (db.transcripts[id] ?? []).filter(r => !before || r.seq < before);
      return send(res, { rows: all.slice(-limit).map(rowOut), more: all.length > limit });
    }
    const op = OPS[p.slice('/brok/app/'.length)];
    if (!op) return send(res, { error: 'not found' }, 404);
    if (!isPost) return send(res, { error: 'POST json only' }, 405);
    return send(res, (await op(input)) ?? { ok: true });
  } catch (e) {
    send(res, { error: e.message }, 400);
  }
}
