import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';

const CHROME_DIR = path.join(os.homedir(), 'Library/Application Support/Google/Chrome');
const PUBLIC_SUFFIX_2 = /^(co|com|org|net|ac|gov|edu)$/;
const SAMESITE = { 0: 'None', 1: 'Lax', 2: 'Strict' };

function run(cmd, args, opts = {}) {
  return new Promise((resolve, reject) =>
    execFile(cmd, args, { maxBuffer: 64 << 20, ...opts }, (err, out, stderr) =>
      err ? reject(new Error(String(stderr || err.message).trim())) : resolve(String(out)),
    ),
  );
}

export function siteOf(input) {
  let host = String(input || '')
    .trim()
    .toLowerCase();
  try {
    host = new URL(host.includes('://') ? host : 'https://' + host).hostname;
  } catch {}
  const labels = host.replace(/^\.+/, '').split('.').filter(Boolean);
  const keep =
    labels.length > 2 &&
    PUBLIC_SUFFIX_2.test(labels[labels.length - 2]) &&
    labels[labels.length - 1].length === 2
      ? 3
      : 2;
  return labels.slice(-keep).join('.');
}

export function profiles() {
  if (!fs.existsSync(CHROME_DIR)) return [];
  let info = {};
  try {
    info =
      JSON.parse(fs.readFileSync(path.join(CHROME_DIR, 'Local State'), 'utf8')).profile?.info_cache ?? {};
  } catch {}
  return fs
    .readdirSync(CHROME_DIR)
    .filter(dir => fs.existsSync(path.join(CHROME_DIR, dir, 'Cookies')))
    .map(dir => ({ dir, name: info[dir]?.name || dir, email: info[dir]?.user_name || null }));
}

let safeStorageKey = null;
async function chromeKey() {
  if (safeStorageKey) return safeStorageKey;
  const pass = (
    await run('/usr/bin/security', ['find-generic-password', '-w', '-s', 'Chrome Safe Storage'], {
      timeout: 120_000,
    })
  ).trim();
  safeStorageKey = crypto.pbkdf2Sync(pass, 'saltysalt', 1003, 16, 'sha1');
  return safeStorageKey;
}

async function queryCookies(profileDir, site) {
  const db = path.join(CHROME_DIR, profileDir, 'Cookies');
  const host = site.replace(/'/g, '');
  const sql =
    `select host_key, name, path, is_secure, is_httponly, expires_utc, samesite, hex(encrypted_value), value ` +
    `from cookies where host_key = '${host}' or host_key = '.${host}' or host_key like '%.${host}';`;
  const rows = (await run('/usr/bin/sqlite3', ['-separator', '\t', `file:${db}?immutable=1`, sql]))
    .split('\n')
    .filter(Boolean)
    .map(line => line.split('\t'));
  let version = 0;
  try {
    version = Number(
      (
        await run('/usr/bin/sqlite3', [
          `file:${db}?immutable=1`,
          "select value from meta where key='version';",
        ])
      ).trim(),
    );
  } catch {}
  return { rows, version };
}

function decrypt(hex, key, version) {
  const buf = Buffer.from(hex, 'hex');
  if (!buf.length) return '';
  if (buf.subarray(0, 3).toString() !== 'v10') return buf.toString();
  const cipher = crypto.createDecipheriv('aes-128-cbc', key, Buffer.alloc(16, ' '));
  let plain = Buffer.concat([cipher.update(buf.subarray(3)), cipher.final()]);
  if (version >= 24) plain = plain.subarray(32);
  return plain.toString('utf8');
}

function toCookie(row, key, version, now) {
  const [domain, name, cookiePath, secure, httpOnly, expires, samesite, hex, value] = row;
  let resolved = value;
  if (!resolved) resolved = decrypt(hex, key, version);
  const expiry = Number(expires) ? Number(expires) / 1e6 - 11644473600 : undefined;
  if (expiry && expiry < now) return null;
  return {
    name,
    value: resolved,
    domain,
    path: cookiePath || '/',
    secure: secure === '1',
    httpOnly: httpOnly === '1',
    ...(expiry ? { expires: expiry } : {}),
    ...(SAMESITE[samesite] ? { sameSite: SAMESITE[samesite] } : {}),
  };
}

export async function read(siteInput, profileDir) {
  const site = siteOf(siteInput);
  if (!site.includes('.')) throw new Error('Not a website: ' + siteInput);
  const candidates = profileDir ? profiles().filter(p => p.dir === profileDir) : profiles();
  if (!candidates.length) throw new Error('Google Chrome with saved logins was not found on this Mac.');

  let best = null;
  for (const profile of candidates) {
    const result = await queryCookies(profile.dir, site).catch(() => ({ rows: [], version: 0 }));
    if (!best || result.rows.length > best.result.rows.length) best = { profile, result };
  }
  if (!best.result.rows.length) throw new Error(`You don't seem to be logged in to ${site} in Chrome.`);

  const key = await chromeKey();
  const now = Date.now() / 1000;
  const cookies = [];
  for (const row of best.result.rows) {
    let cookie = null;
    try {
      cookie = toCookie(row, key, best.result.version, now);
    } catch {
      continue;
    }
    if (cookie) cookies.push(cookie);
  }
  return { site, profile: best.profile, cookies };
}

export async function inject(cdpPort, cookies) {
  const version = await (await fetch(`http://127.0.0.1:${cdpPort}/json/version`)).json();
  const url = version.webSocketDebuggerUrl.replace(/^ws:\/\/[^/]+/, `ws://127.0.0.1:${cdpPort}`);
  const ws = new WebSocket(url);
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = () => reject(new Error('Could not reach the Bot computer browser'));
  });
  return new Promise((resolve, reject) => {
    ws.onmessage = event => {
      const msg = JSON.parse(event.data);
      if (msg.id === 1) msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result);
    };
    ws.send(JSON.stringify({ id: 1, method: 'Storage.setCookies', params: { cookies } }));
  }).finally(() => ws.close());
}

export async function preview(siteInput) {
  const site = siteOf(siteInput);
  const found = [];
  for (const profile of profiles()) {
    const result = await queryCookies(profile.dir, site).catch(() => ({ rows: [] }));
    if (result.rows.length) found.push({ ...profile, count: result.rows.length });
  }
  return { site, profiles: found.sort((a, b) => b.count - a.count) };
}
