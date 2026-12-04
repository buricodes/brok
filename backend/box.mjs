// Bot computers: one local Docker container per Bot (Linux desktop + Chromium).
// Shown live in the Computer tab (noVNC) and driven by the Bot over CDP (browser tools).
// Optional: if Docker isn't running or boxes are off in setup, Bots simply work on this Mac.
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as C from './config.mjs';
import * as P from './platform.mjs';

const IMAGE = process.env.BROK_BOX_IMAGE || 'brok-box:1';
const LIBRARY = process.env.BROK_LIBRARY || path.join(os.homedir(), 'Brok/library');
const DOCKER = ['/usr/local/bin/docker', '/opt/homebrew/bin/docker'].find(f => fs.existsSync(f)) || 'docker';
const IDLE_MS = 30 * 60_000;
const lastUse = new Map();
const name = agentId => 'brok-box-' + String(agentId).replace(/[^a-zA-Z0-9]/g, '').slice(0, 24);
const docker = (args, timeout = 60_000) => new Promise(res => execFile(DOCKER, args, { timeout }, (e, out, err) => res({ ok: !e, out: String(out).trim(), err: String(err) })));

let avail = { at: 0, ok: false };
// Docker Desktop's image store sometimes can't inspect a short name it lists, so ask `image ls`.
async function hasImage(timeout) { const r = await docker(['image', 'ls', '-q', IMAGE], timeout); return r.ok && r.out.length > 0; }

async function dockerUp(timeout = 5000) { const r = await docker(['info', '--format', '{{.ServerVersion}}'], timeout); return r.ok && r.out.length > 0; }
let dockerStart = null;
// Start Docker Desktop if its daemon is down (e.g. after a reboot), so Bots can wake their computers unattended.
async function ensureDocker() {
  if (C.get().boxes === false) return false;
  if (await dockerUp(5000)) return true;
  if (!dockerStart) {
    dockerStart = (async () => {
      if (P.MAC) execFile('/usr/bin/open', ['-ga', 'Docker'], () => {});
      for (let i = 0; i < 45; i++) { await new Promise(r => setTimeout(r, 2000)); if (await dockerUp(4000)) { avail = { at: 0, ok: false }; return true; } }
      return false;
    })().finally(() => { dockerStart = null; });
  }
  return dockerStart;
}

export async function available() {
  // (cache reset by setup changes via available.reset)
  if (C.get().boxes === false) return false;
  if (Date.now() - avail.at < 30_000) return avail.ok;
  const ok = await hasImage(10_000);
  avail = { at: Date.now(), ok };
  return ok;
}
async function ports(n) {
  const a = await docker(['port', n, '6080/tcp']), b = await docker(['port', n, '9223/tcp']);
  const p = s => Number(s.out.split('\n')[0]?.split(':').pop()) || null;
  return { novnc: p(a), cdp: p(b) };
}
async function running(n) { const r = await docker(['inspect', '-f', '{{.State.Running}}', n], 10_000); return r.ok ? r.out === 'true' : null; }

// Start (or reuse) the Bot's computer. Returns {novnc, cdp} or null.
export async function ensure(agentId) {
  await ensureDocker();
  if (!(await available())) return null;
  const n = name(agentId); lastUse.set(agentId, Date.now());
  const st = await running(n);
  if (st !== true) {
    if (st === false) await docker(['rm', '-f', n]);
    fs.mkdirSync(LIBRARY, { recursive: true });
    const r = await docker(['run', '-d', '--name', n, '--hostname', n, '--shm-size=1g', '--memory=2g', '--label', 'brok.box=1',
      '-p', '127.0.0.1::6080', '-p', '127.0.0.1::9223', '-v', `${n}-home:/home/box`, '-v', `${LIBRARY}:/home/box/library`, IMAGE], 120_000);
    if (!r.ok) return null;
  }
  for (let i = 0; i < 40; i++) {
    const p = await ports(n);
    if (p.novnc && p.cdp) { const ok = await fetch(`http://127.0.0.1:${p.cdp}/json/version`).then(r => r.ok, () => false); if (ok) return p; }
    await new Promise(r => setTimeout(r, 500));
  }
  return ports(n);
}
const vncUrl = p => `http://127.0.0.1:${p}/vnc.html?autoconnect=1&resize=scale&reconnect=1&show_dot=1&path=websockify`;

// Sandbox status shape: {state, vncUrl}. null => works on this device.
export async function status(agentId, wake) {
  if (wake) await ensureDocker();
  if (!(await available())) return null;
  const n = name(agentId);
  let st = await running(n);
  if (wake) { const p = await ensure(agentId); return p?.novnc ? { state: 'running', vncUrl: vncUrl(p.novnc) } : null; }
  if (!st) return { state: 'hibernated' };
  const p = await ports(n); lastUse.set(agentId, Date.now());
  return p.novnc ? { state: 'running', vncUrl: vncUrl(p.novnc) } : null;
}
export const shellPrefix = agentId => `${DOCKER} exec ${name(agentId)} bash -lc`;

// Sleep idle computers: remove the container (login and files live in the named volume), so the next
// wake is a fresh container with a clean /tmp and no stale X/Chromium locks.
setInterval(async () => {
  for (const [id, t] of lastUse) if (Date.now() - t > IDLE_MS) { lastUse.delete(id); await docker(['rm', '-f', name(id)]); }
}, 60_000).unref();

// ---- setup helpers ---------------------------------------------------------------------------------------
let build = { state: 'idle', log: '' };
export async function info() {
  const d = await docker(['info', '--format', '{{.ServerVersion}}'], 8_000);
  const img = { ok: d.ok && await hasImage(8_000) };
  return { dockerInstalled: fs.existsSync(DOCKER) || DOCKER === 'docker', dockerRunning: d.ok, imageReady: img.ok, enabled: C.get().boxes !== false, build: build.state };
}
export function buildImage() {
  if (build.state === 'building') return build;
  build = { state: 'building', log: '' };
  const dir = fileURLToPath(new URL('./box/', import.meta.url));
  const ch = execFile(DOCKER, ['build', '-t', IMAGE, dir], { timeout: 30 * 60_000 }, e => { build.state = e ? 'failed' : 'done'; avail.at = 0; });
  ch.stdout?.on('data', d => build.log = (build.log + d).slice(-4000)); ch.stderr?.on('data', d => build.log = (build.log + d).slice(-4000));
  return build;
}

available.reset = () => { avail.at = 0; };
