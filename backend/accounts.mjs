import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, execFile } from 'node:child_process';
import { db, save, now, rid } from './store.mjs';
import * as C from './config.mjs';

const ROOT = path.join(os.homedir(), 'Library/Application Support/Brok/claude-accounts');
const DEFAULT_DIR = path.join(os.homedir(), '.claude');
const BOT_DIRS = /Brok-bots-/;
fs.mkdirSync(ROOT, { recursive: true });

const env = dir => { const e = { ...process.env, CLAUDECODE: '' }; if (dir) e.CLAUDE_CONFIG_DIR = dir; else delete e.CLAUDE_CONFIG_DIR; return e; };
const own = () => fs.readdirSync(ROOT, { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name);
const dirOf = id => id === 'default' ? null : id === 'legacy' ? C.get().claudeConfigDir || null : path.join(ROOT, id);
export const currentId = () => {
  const d = C.get().claudeConfigDir; if (!d) return 'default';
  return d.startsWith(ROOT + path.sep) ? path.basename(d) : 'legacy';
};

const statusCache = new Map();
function authStatus(id) {
  const hit = statusCache.get(id); if (hit && now() - hit.at < 60_000) return Promise.resolve(hit.v);
  const bin = C.claudeBin(); if (!bin) return Promise.resolve({ loggedIn: false });
  return new Promise(res => execFile(bin, ['auth', 'status', '--json'], { env: env(dirOf(id)), timeout: 15_000 }, (e, out) => {
    let v = { loggedIn: false }; try { v = JSON.parse(out); } catch {}
    const s = { loggedIn: !!v.loggedIn, email: v.email || null, org: v.orgName || null, plan: v.subscriptionType || null, method: v.authMethod || null };
    statusCache.set(id, { at: now(), v: s }); res(s);
  }));
}

const usageCache = new Map();
function planUsage(id) {
  const hit = usageCache.get(id); if (hit && now() - hit.at < 120_000) return Promise.resolve(hit.v);
  const bin = C.claudeBin(); if (!bin) return Promise.resolve(null);
  return new Promise(res => execFile(bin, ['-p', '/usage', '--output-format', 'json', '--no-session-persistence'], { env: env(dirOf(id)), cwd: os.tmpdir(), timeout: 30_000 }, (e, out) => {
    let text = ''; try { text = JSON.parse(out).result || ''; } catch {}
    const v = text.split('\n').map(l => l.match(/^(.+?):\s*(\d+)% used(?:\s*·\s*resets\s*(.+))?$/)).filter(Boolean)
      .map(m => ({ label: m[1].replace(/^Current /, '').replace(/^\w/, c => c.toUpperCase()), percent: +m[2], resets: (m[3] || '').replace(/\s*\([^)]*\)\s*$/, '') }));
    usageCache.set(id, { at: now(), v }); res(v);
  }));
}

function todayUsd(id) {
  const from = new Date(); from.setHours(0, 0, 0, 0);
  return (db.usage ?? []).filter(r => r.at >= +from && (r.account || 'default') === id).reduce((a, r) => a + r.costUsd, 0);
}

export async function list() {
  const cur = currentId();
  const ids = ['default', ...own(), ...(cur === 'legacy' ? ['legacy'] : [])];
  const rows = await Promise.all(ids.map(async id => {
    const label = (db.accountLabels ?? {})[id] || null;
    const base = { id, current: id === cur, label, usdToday: +todayUsd(id).toFixed(2), limit: (db.accountLimits ?? {})[id] || null };
    return { ...base, kind: id === 'default' ? 'default' : id === 'legacy' ? 'legacy' : 'brok', status: await authStatus(id) };
  }));
  return { accounts: rows, mode: C.mode(), plan: C.get().subscriptionKind || 'local', signingIn: [...signing.keys()] };
}

const signing = new Map();
export function add() {
  const bin = C.claudeBin(); if (!bin) throw new Error('Claude Code is not installed');
  const id = rid('acct_'); const dir = dirOf(id); fs.mkdirSync(dir, { recursive: true });
  const child = spawn(bin, ['auth', 'login', '--claudeai'], { env: env(dir), stdio: ['ignore', 'ignore', 'ignore'] });
  const timer = setTimeout(() => child.kill(), 10 * 60_000);
  signing.set(id, child);
  child.on('close', async () => {
    clearTimeout(timer); signing.delete(id); statusCache.delete(id);
    const st = await authStatus(id);
    const dup = st.loggedIn && st.email && (await Promise.all(own().filter(o => o !== id).map(async o => (await authStatus(o)).email))).includes(st.email);
    if (!st.loggedIn || dup) fs.rmSync(dir, { recursive: true, force: true });
  });
  return id;
}
export async function usage() {
  const ids = ['default', ...own(), ...(currentId() === 'legacy' ? ['legacy'] : [])];
  const out = await Promise.all(ids.map(async id => [id, (await authStatus(id)).loggedIn ? await planUsage(id) : null]));
  return Object.fromEntries(out);
}
export function cancelSignIn(id) { signing.get(id)?.kill(); }

function copySessions(fromDir, toDir) {
  const src = path.join(fromDir || DEFAULT_DIR, 'projects'), dst = path.join(toDir || DEFAULT_DIR, 'projects');
  if (!fs.existsSync(src) || src === dst) return 0;
  let n = 0;
  for (const d of fs.readdirSync(src).filter(d => BOT_DIRS.test(d))) {
    fs.cpSync(path.join(src, d), path.join(dst, d), { recursive: true, force: false, errorOnExist: false }); n++;
  }
  return n;
}

export async function select(id) {
  if (id !== 'default' && !own().includes(id)) throw new Error('Unknown account');
  if (!(await authStatus(id)).loggedIn) throw new Error('That account is not signed in');
  const from = C.get().claudeConfigDir || null, to = dirOf(id);
  const copied = copySessions(from, to);
  C.set({ claudeConfigDir: to || '', agentMode: 'claude', subscriptionKind: 'local' });
  return { copied };
}

export async function remove(id) {
  if (!own().includes(id)) throw new Error('Only accounts added in Brok can be removed here');
  if (currentId() === id) throw new Error('Switch the bots to another account first');
  const bin = C.claudeBin();
  if (bin) await new Promise(res => execFile(bin, ['auth', 'logout'], { env: env(dirOf(id)), timeout: 15_000 }, () => res()));
  fs.rmSync(dirOf(id), { recursive: true, force: true });
  statusCache.delete(id); if (db.accountLabels) delete db.accountLabels[id]; save();
}
export function rename(id, label) { (db.accountLabels ??= {})[id] = String(label || '').slice(0, 40); save(); }

const LIMIT = /(hit|reached)[^.\n]*\blimit\b[^\n]*/i;
export function noteResult(text, ok) {
  const id = currentId(), lim = (db.accountLimits ??= {});
  const m = typeof text === 'string' && text.match(LIMIT);
  if (m) { lim[id] = { message: m[0].trim().slice(0, 240), at: now() }; save(); return lim[id]; }
  if (ok && lim[id]) { delete lim[id]; save(); }
  return null;
}
