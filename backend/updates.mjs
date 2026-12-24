import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { db, save, now } from './store.mjs';
import * as Platform from './platform.mjs';
import * as Inbox from './inbox.mjs';
import * as Attention from './attention.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
export const REPO = process.env.BROK_REPO || 'buricodes/brok';
const EVERY = 6 * 60 * 60_000;

function readVersion() {
  for (const f of [path.join(here, 'version.json'), path.join(here, '../package.json')]) {
    try {
      const v = JSON.parse(fs.readFileSync(f, 'utf8')).version;
      if (v) return String(v);
    } catch {}
  }
  return '0.0.0';
}
export const VERSION = readVersion();

const parts = v =>
  String(v)
    .replace(/^v/, '')
    .split(/[.-]/)
    .slice(0, 3)
    .map(n => parseInt(n, 10) || 0);
export function newer(a, b) {
  const x = parts(a);
  const y = parts(b);
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i];
  return false;
}

const st = () => (db.update ??= {});
let checking = null;

export function state() {
  const u = st();
  return {
    current: VERSION,
    latest: u.latest || null,
    notes: u.notes || '',
    url: u.url || '',
    publishedAt: u.publishedAt || null,
    checkedAt: u.checkedAt || null,
    available: !!u.latest && newer(u.latest, VERSION),
    installing: !!u.installing,
    canInstall: canInstall(),
    error: u.error || null,
  };
}

export function check({ quiet = false } = {}) {
  if (checking) return checking;
  checking = (async () => {
    const r = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, {
      headers: { accept: 'application/vnd.github+json', 'user-agent': 'brok-app' },
      signal: AbortSignal.timeout(15_000),
    });
    if (r.status === 404) {
      Object.assign(st(), { checkedAt: now(), error: null });
      save();
      return state();
    }
    if (!r.ok) throw new Error(`GitHub answered ${r.status}`);
    const j = await r.json();
    const latest = String(j.tag_name || '').replace(/^v/, '');
    Object.assign(st(), {
      latest,
      notes: String(j.body || '').slice(0, 4000),
      url: j.html_url || '',
      publishedAt: j.published_at || null,
      checkedAt: now(),
      error: null,
    });
    save();
    if (latest && newer(latest, VERSION) && st().toldFor !== latest && !quiet) announce(latest);
    return state();
  })()
    .catch(e => {
      Object.assign(st(), { checkedAt: now(), error: e.message });
      save();
      return state();
    })
    .finally(() => {
      checking = null;
    });
  return checking;
}

function announce(latest) {
  st().toldFor = latest;
  save();
  const message = `Brok ${latest} is out (you have ${VERSION}). Open Settings, General, or click the update button in the sidebar to install it.`;
  Inbox.add({
    botId: db.settings.mainAgentId,
    section: 'heads',
    title: 'Update available',
    message,
    key: `update:${latest}`,
    level: 'attention',
  });
  Attention.pushAlert({
    botId: db.settings.mainAgentId,
    botName: 'Brok',
    title: `Brok ${latest} is ready`,
    message: 'A new version of Brok is ready to install.',
    kind: 'info',
    level: 'info',
  });
  Platform.notify(`Brok ${latest} is ready`, 'Open Brok to install the update.');
}

function appPath() {
  if (Platform.MAC) {
    const m = process.execPath.match(/^(.*?\.app)\//);
    return m ? m[1] : null;
  }
  if (Platform.LINUX) {
    const d = path.resolve(here, '../..');
    return fs.existsSync(path.join(d, 'brok-app')) ? d : null;
  }
  return null;
}
export function canInstall() {
  const app = appPath();
  if (!app) return false;
  return Platform.MAC ? path.basename(app) === 'Brok.app' : true;
}

export function install() {
  if (!canInstall())
    throw new Error(
      'This copy of Brok was not installed with the installer, so update it the way you set it up.',
    );
  const u = st();
  if (u.installing && now() - u.installing < 10 * 60_000) return state();
  u.installing = now();
  save();
  const app = appPath();
  const env = {
    ...process.env,
    BROK_REPO: REPO,
    BROK_UPDATE: '1',
    ...(Platform.MAC ? { BROK_DEST: path.dirname(app) } : { BROK_DEST: app }),
  };
  delete env.ELECTRON_RUN_AS_NODE;
  fs.mkdirSync(Platform.LOGS, { recursive: true });
  const log = fs.openSync(path.join(Platform.LOGS, 'update.log'), 'a');
  const cmd = `curl -fsSL https://raw.githubusercontent.com/${REPO}/main/install.sh | bash`;
  spawn('/bin/bash', ['-c', cmd], { env, detached: true, stdio: ['ignore', log, log] }).unref();
  return state();
}

export function start() {
  if (st().installing) {
    delete st().installing;
    save();
  }
  if (st().latest && !newer(st().latest, VERSION)) {
    delete st().toldFor;
    save();
  }
  setTimeout(() => check(), 20_000);
  setInterval(() => check(), EVERY);
}
