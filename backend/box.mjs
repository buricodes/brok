// Bot computers: one local Docker container per Bot (Linux desktop + Chromium).
// Shown live in the Computer tab (noVNC) and driven by the Bot over CDP (browser tools).
// Optional: if Docker isn't running or boxes are off in setup, Bots simply work on this Mac.
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as Config from './config.mjs';
import * as Platform from './platform.mjs';
import * as Logins from './logins.mjs';
import { db, save } from './store.mjs';

const IMAGE = process.env.BROK_BOX_IMAGE || 'brok-box:1';
export const LIBRARY = process.env.BROK_LIBRARY || path.join(os.homedir(), 'Brok/library');
const SPOTS = [
  '/usr/local/bin/docker',
  '/opt/homebrew/bin/docker',
  '/usr/bin/docker',
  path.join(Platform.HOME, '.docker/bin/docker'),
  '/Applications/Docker.app/Contents/Resources/bin/docker',
];
const binary = () => SPOTS.find(f => fs.existsSync(f)) || 'docker';
export const installed = () => binary() !== 'docker';
const dockerEnv = () => ({
  ...process.env,
  PATH: [
    path.dirname(binary()),
    '/Applications/Docker.app/Contents/Resources/bin',
    process.env.PATH || '/usr/bin:/bin',
  ].join(':'),
});
const lastUse = new Map();
const GB = 1024 ** 3;
let isBusy = () => [];
export const setBusy = fn => {
  isBusy = fn;
};
const HELD_MS = 2 * 60_000;
const ROOM_WAIT_MS = 45_000;
const held = new Map();
const renewing = new Map();
export function hold(agentId) {
  const n = name(agentId);
  held.set(n, Date.now());
  lastUse.set(n, Date.now());
}
function busyBoxes(except) {
  const using = [...held].filter(([, at]) => Date.now() - at < HELD_MS).map(([n]) => n);
  return new Set([
    ...isBusy()
      .filter(id => id !== except)
      .map(name),
    ...using,
    ...renewing.keys(),
  ]);
}

export function budget() {
  const ram = Math.round(os.totalmem() / GB);
  const pick = Config.get().boxMax;
  const auto = ram <= 16 ? 1 : ram <= 32 ? 2 : 3;
  let free = 0;
  try {
    const s = fs.statfsSync(os.homedir());
    free = (s.bavail * s.bsize) / GB;
  } catch {}
  return {
    ram,
    freeDisk: Math.round(free),
    auto,
    picked: Number(pick) > 0,
    max: Number(pick) > 0 ? Math.min(6, Number(pick)) : auto,
    memory: ram <= 8 ? '1g' : ram <= 16 ? '1536m' : '2g',
    shm: ram <= 16 ? '512m' : '1g',
    idleMs: (ram <= 16 ? 10 : 30) * 60_000,
  };
}
const name = agentId =>
  'brok-box-' +
  String(agentId)
    .replace(/[^a-zA-Z0-9]/g, '')
    .slice(0, 24);
const docker = (args, timeout = 60_000) =>
  new Promise(res =>
    execFile(binary(), args, { timeout, env: dockerEnv() }, (e, out, err) =>
      res({ ok: !e, out: String(out).trim(), err: String(err) }),
    ),
  );

let avail = { at: 0, ok: false };
// Docker Desktop's image store sometimes can't inspect a short name it lists, so ask `image ls`.
async function hasImage(timeout) {
  const r = await docker(['image', 'ls', '-q', IMAGE], timeout);
  return r.ok && r.out.length > 0;
}

async function dockerUp(timeout = 5000) {
  const r = await docker(['info', '--format', '{{.ServerVersion}}'], timeout);
  return r.ok && r.out.length > 0;
}
let dockerStart = null;
let gaveUp = 0;
const RETRY_MS = 10 * 60_000;
// Start Docker Desktop if its daemon is down (e.g. after a reboot), so Bots can wake their computers unattended.
// Without Docker, or just after it failed to start, answer at once so the Bot works without a computer.
async function ensureDocker() {
  if (Config.get().boxes === false || !installed()) return false;
  if (await dockerUp(5000)) {
    gaveUp = 0;
    return true;
  }
  if (!Platform.MAC || Date.now() - gaveUp < RETRY_MS) return false;
  if (!dockerStart) {
    dockerStart = (async () => {
      let missing = false;
      execFile('/usr/bin/open', ['-ga', 'Docker'], e => {
        missing = !!e;
      });
      for (let i = 0; i < 45 && !missing; i++) {
        await new Promise(r => setTimeout(r, 2000));
        if (await dockerUp(4000)) {
          avail = { at: 0, ok: false };
          gaveUp = 0;
          return true;
        }
      }
      gaveUp = Date.now();
      return false;
    })().finally(() => {
      dockerStart = null;
    });
  }
  return dockerStart;
}

export async function available() {
  // (cache reset by setup changes via available.reset)
  if (Config.get().boxes === false) return false;
  if (Date.now() - avail.at < 30_000) return avail.ok;
  const ok = await hasImage(10_000);
  avail = { at: Date.now(), ok };
  return ok;
}
async function ports(n) {
  const a = await docker(['port', n, '6080/tcp']);
  const b = await docker(['port', n, '9223/tcp']);
  const p = s => Number(s.out.split('\n')[0]?.split(':').pop()) || null;
  return { novnc: p(a), cdp: p(b) };
}
async function liveBoxes() {
  const r = await docker(['ps', '--filter', 'label=brok.box=1', '--format', '{{.Names}}'], 10_000);
  return r.ok ? r.out.split('\n').filter(Boolean) : [];
}

const shares = n => Object.entries(db.agents).some(([id, a]) => name(id) === n && !a.privateLogins);
async function sharedBoxes(only) {
  const out = [];
  for (const n of only || (await liveBoxes()))
    if (shares(n)) {
      const p = await ports(n);
      if (p.cdp) out.push({ name: n, cdp: p.cdp });
    }
  return out;
}
export const syncLogins = async () => Logins.sync(await sharedBoxes());

async function sleepBox(n) {
  await Logins.sync(await sharedBoxes());
  Logins.forget(n);
  await docker(
    [
      'exec',
      n,
      'bash',
      '-c',
      'rm -rf ~/.chrome/Default/Cache ~/.chrome/Default/"Code Cache" ~/.chrome/Default/"Service Worker"/CacheStorage ~/.chrome/GrShaderCache ~/.cache',
    ],
    20_000,
  );
  if (busyBoxes().has(n)) return;
  await docker(['rm', '-f', n]);
  lastUse.delete(n);
}

async function makeRoom(agentId) {
  const b = budget();
  const until = Date.now() + ROOM_WAIT_MS;
  while (true) {
    const others = (await liveBoxes()).filter(n => n !== name(agentId));
    if (others.length < b.max) return true;
    const busy = busyBoxes(agentId);
    const idle = others
      .filter(n => !busy.has(n))
      .sort((x, y) => (lastUse.get(x) || 0) - (lastUse.get(y) || 0));
    if (idle.length) {
      await sleepBox(idle[0]);
      continue;
    }
    if (Date.now() > until) return false;
    await new Promise(r => setTimeout(r, 5000));
  }
}

async function running(n) {
  const r = await docker(['inspect', '-f', '{{.State.Running}}', n], 10_000);
  return r.ok ? r.out === 'true' : null;
}

// Start (or reuse) the Bot's computer. Returns {novnc, cdp} or null.
export async function ensure(agentId, mine = false) {
  if (!mine && renewing.has(name(agentId))) await renewing.get(name(agentId)).done.catch(() => {});
  await ensureDocker();
  if (!(await available())) return null;
  const n = name(agentId);
  lastUse.set(n, Date.now());
  const st = await running(n);
  if (st !== true) {
    if (st === false) {
      Logins.forget(n);
      await docker(['rm', '-f', n]);
    }
    if (!(await makeRoom(agentId))) return null;
    fs.mkdirSync(LIBRARY, { recursive: true });
    const b = budget();
    const r = await docker(
      [
        'run',
        '-d',
        '--name',
        n,
        '--hostname',
        n,
        `--shm-size=${b.shm}`,
        `--memory=${b.memory}`,
        `--memory-swap=${b.memory}`,
        '--cpus=2',
        '--label',
        'brok.box=1',
        '-p',
        '127.0.0.1::6080',
        '-p',
        '127.0.0.1::9223',
        '-v',
        `${n}-home:/home/box`,
        '-v',
        `${LIBRARY}:/home/box/library`,
        ...(Platform.MAC ? [] : ['--add-host', 'host.docker.internal:host-gateway']),
        IMAGE,
      ],
      120_000,
    );
    if (!r.ok) return null;
  }
  for (let i = 0; i < 40; i++) {
    const p = await ports(n);
    if (p.novnc && p.cdp) {
      const ok = await fetch(`http://127.0.0.1:${p.cdp}/json/version`).then(
        r => r.ok,
        () => false,
      );
      if (ok) {
        if (shares(n)) await syncLogins();
        return p;
      }
    }
    await new Promise(r => setTimeout(r, 500));
  }
  return ports(n);
}
export async function awake(agentId) {
  const n = name(agentId);
  return (await running(n)) === true ? (await ports(n)).cdp || 0 : 0;
}
const vncUrl = p =>
  `http://127.0.0.1:${p}/vnc.html?autoconnect=1&resize=scale&reconnect=1&show_dot=1&path=websockify`;

// Sandbox status shape: {state, vncUrl}. null => works on this device.
export async function status(agentId, wake) {
  if (wake) await ensureDocker();
  if (!(await available())) return null;
  const n = name(agentId);
  let st = await running(n);
  if (wake) {
    const p = await ensure(agentId);
    return p?.novnc ? { state: 'running', vncUrl: vncUrl(p.novnc) } : null;
  }
  if (!st) return { state: 'hibernated' };
  const p = await ports(n);
  return p.novnc ? { state: 'running', vncUrl: vncUrl(p.novnc) } : null;
}
export function exec(agentId, args, { input, ms = 60_000, root = false } = {}) {
  return new Promise(res => {
    const options = [...(input === undefined ? [] : ['-i']), ...(root ? ['-u', '0'] : [])];
    const child = execFile(
      binary(),
      ['exec', ...options, name(agentId), ...args],
      { timeout: ms, env: dockerEnv(), maxBuffer: 8e6 },
      (e, out, err) =>
        res({ ok: !e, code: e?.code ?? 0, out: String(out), err: String(err) || (e ? e.message : '') }),
    );
    child.stdin.on('error', () => {});
    if (input !== undefined) child.stdin.end(input);
  });
}
export const copyIn = (agentId, from, to) => docker(['cp', from, `${name(agentId)}:${to}`], 120_000);
export const copyOut = (agentId, from, to) => docker(['cp', `${name(agentId)}:${from}`, to], 120_000);
export async function imageCanFilm() {
  const r = await docker(['image', 'ls', '-q', '--filter', 'label=brok.film=1', IMAGE], 10_000);
  return r.ok && r.out.length > 0;
}
export async function restart(agentId) {
  await sleepBox(name(agentId));
  return ensure(agentId);
}
export const shellPrefix = agentId => `${binary()} exec ${name(agentId)} bash -lc`;

// Sleep idle computers: remove the container (login and files live in the named volume), so the next
// wake is a fresh container with a clean /tmp and no stale X/Chromium locks.
async function sweep() {
  const idle = budget().idleMs;
  const busy = busyBoxes();
  const live = await liveBoxes();
  for (const n of live) if (!lastUse.has(n) || busy.has(n)) lastUse.set(n, Date.now());
  for (const n of live) if (Date.now() - lastUse.get(n) > idle && !busy.has(n)) await sleepBox(n);
  const dead = await docker(
    ['ps', '-a', '--filter', 'label=brok.box=1', '--filter', 'status=exited', '--format', '{{.Names}}'],
    10_000,
  );
  for (const n of dead.out.split('\n').filter(Boolean)) {
    Logins.forget(n);
    await docker(['rm', '-f', n]);
  }
  await syncLogins();
}
setInterval(() => {
  if (Config.get().boxes !== false)
    dockerUp(3000)
      .then(up => up && sweep())
      .catch(() => {});
}, 60_000).unref();

export async function forgetBot(agentId) {
  const n = name(agentId);
  lastUse.delete(n);
  held.delete(n);
  Logins.forget(n);
  await docker(['rm', '-f', n]);
  await docker(['volume', 'rm', n + '-home']);
}

export async function plan(agentId) {
  const n = name(agentId);
  const a = db.agents[agentId];
  if (Config.get().boxes === false) return { can: false, why: 'Bot computers are switched off in Settings.' };
  if (!(await dockerUp(4000)) || !(await available()))
    return {
      can: false,
      why: 'Docker is not running, so there is no computer to clean. Open Docker and try again.',
    };
  return {
    can: true,
    on: (await running(n)) === true,
    shared: !a?.privateLogins,
    step: renewing.get(n)?.step || '',
  };
}
export async function picture(agentId) {
  const n = name(agentId);
  const p = (await running(n)) === true ? await ports(n) : null;
  if (!p?.cdp) return null;
  return Logins.shot(p.cdp).catch(() => null);
}
export function renew(agentId, { alone = false, onStep = () => {} } = {}) {
  const n = name(agentId);
  const a = db.agents[agentId];
  if (!a) throw new Error('That Bot is not there any more.');
  if (renewing.has(n)) return renewing.get(n).done;
  const job = { step: 'close' };
  const at = step => {
    job.step = step;
    onStep(step);
  };
  renewing.set(n, job);
  job.done = (async () => {
    at('close');
    if (shares(n)) await syncLogins();
    Logins.forget(n);
    if (alone) a.privateLogins = true;
    save();
    await docker(['rm', '-f', n]);
    if ((await running(n)) !== null)
      throw new Error('Docker did not close the old computer. Restart Docker and try again.');
    at('clear');
    const v = n + '-home';
    for (let i = 0; i < 5; i++) {
      await docker(['volume', 'rm', v]);
      if (!(await docker(['volume', 'inspect', v], 10_000)).ok) break;
      if (i === 4) throw new Error('The old disk could not be cleared. Restart Docker and try again.');
      await new Promise(r => setTimeout(r, 1000));
    }
    at('new');
    const p = await ensure(agentId, true);
    if (!p?.novnc)
      throw new Error(
        `The old computer is cleared, but a new one did not start. It starts by itself when ${a.name} needs it.`,
      );
    lastUse.set(n, Date.now());
    at('done');
  })().finally(() => renewing.delete(n));
  job.done.catch(() => {});
  return job.done;
}

// ---- setup helpers ---------------------------------------------------------------------------------------
let build = { state: 'idle', log: '' };
export async function info() {
  const d = await docker(['info', '--format', '{{.ServerVersion}}'], 8_000);
  const img = { ok: d.ok && (await hasImage(8_000)) };
  return {
    dockerInstalled: installed(),
    dockerRunning: d.ok,
    imageReady: img.ok,
    enabled: Config.get().boxes !== false,
    build: build.state,
    budget: budget(),
  };
}
export const up = () => dockerUp(4000);
export const building = () => build.state === 'building';
export function buildImage() {
  if (build.state === 'building') return build;
  build = { state: 'building', log: '' };
  const dir = fileURLToPath(new URL('./box/', import.meta.url));
  const ch = execFile(
    binary(),
    ['build', '-t', IMAGE, dir],
    { timeout: 30 * 60_000, env: dockerEnv(), maxBuffer: 1 << 26 },
    e => {
      build.state = e ? 'failed' : 'done';
      avail.at = 0;
    },
  );
  ch.stdout?.on('data', d => (build.log = (build.log + d).slice(-4000)));
  ch.stderr?.on('data', d => (build.log = (build.log + d).slice(-4000)));
  return build;
}

available.reset = () => {
  avail.at = 0;
  gaveUp = 0;
};
