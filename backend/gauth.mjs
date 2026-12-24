import crypto from 'node:crypto';
import * as Platform from './platform.mjs';
import * as KeyStore from './keystore.mjs';
import { vault } from './vault.mjs';

const TEST = process.env.BROK_GOOGLE_TEST || '';
const PORT = Number(process.env.BROK_PORT || 8799);
const BACK = `http://127.0.0.1:${PORT}/brok/google/back`;
const SCOPE = 'https://www.googleapis.com/auth/drive.file';
const TYPES =
  'application/vnd.google-apps.spreadsheet,application/vnd.google-apps.document,application/vnd.google-apps.presentation';
export const at = host => (TEST ? `${TEST}/${host}` : `https://${host}`);
const VAULT = vault('google.enc', 'Brok Google');
export class SignedOut extends Error {}
const WAIT_MS = 15 * 60_000;

export const client = () => {
  const [id, secret] = KeyStore.read('Brok Google', 'client').split('|');
  return id ? { id, secret: secret || '' } : null;
};
export function setClient(raw) {
  let id = String(raw.id || '').trim();
  let secret = String(raw.secret || '').trim();
  if (id.startsWith('{')) {
    try {
      const j = JSON.parse(id);
      const c = j.installed || j.web || {};
      if (j.web) throw new Error('web');
      id = c.client_id || '';
      secret = c.client_secret || '';
    } catch (e) {
      throw new Error(
        e.message === 'web'
          ? 'That one is for a website. Make one of the kind Desktop app.'
          : 'Google’s file could not be read. Paste all of it.',
      );
    }
  }
  if (!/^[\w.-]+\.apps\.googleusercontent\.com$/.test(id))
    throw new Error('The client ID ends with .apps.googleusercontent.com.');
  if (!/^[\w-]{8,200}$/.test(secret)) throw new Error('Paste the client secret as well.');
  KeyStore.write('Brok Google', 'client', `${id}|${secret}`);
}
export const dropClient = () => KeyStore.remove('Brok Google', 'client');

let flow = null;
export const waiting = () => !!flow;
export const reopen = () => {
  if (flow) Platform.open(flow.page);
  return !!flow;
};
export function cancel() {
  if (flow) finish(new Error(''));
}
function finish(e, v) {
  const f = flow;
  flow = null;
  clearTimeout(f.timer);
  e ? f.rej(e) : f.res(v);
}

export function pick() {
  const c = client();
  if (!c) throw new Error('Set Google up first.');
  cancel();
  const state = crypto.randomBytes(24).toString('base64url');
  const verifier = crypto.randomBytes(48).toString('base64url');
  const u = new URL(at('accounts.google.com') + '/o/oauth2/v2/auth');
  for (const [k, v] of Object.entries({
    client_id: c.id,
    redirect_uri: BACK,
    response_type: 'code',
    scope: SCOPE,
    access_type: 'offline',
    prompt: 'consent',
    trigger_onepick: 'true',
    allow_multiple: 'true',
    mimetypes: TYPES,
    state,
    code_challenge: crypto.createHash('sha256').update(verifier).digest('base64url'),
    code_challenge_method: 'S256',
  }))
    u.searchParams.set(k, v);
  const done = new Promise((res, rej) => {
    flow = {
      state,
      verifier,
      page: u.href,
      client: c,
      res,
      rej,
      timer: setTimeout(() => finish(new Error('That took too long. Try again.')), WAIT_MS),
    };
  });
  done.catch(() => {});
  Platform.open(u.href);
  return done;
}

async function token(form) {
  let r;
  try {
    r = await fetch(at('oauth2.googleapis.com') + '/token', {
      method: 'POST',
      body: new URLSearchParams(form),
      signal: AbortSignal.timeout(20_000),
      redirect: 'error',
    });
  } catch {
    throw new Error('Google could not be reached. Check your internet connection and try again.');
  }
  const j = await r.json().catch(() => ({}));
  if (r.ok && j.access_token)
    return {
      access: j.access_token,
      refresh: j.refresh_token || form.refresh_token || '',
      until: Date.now() + (Number(j.expires_in) || 3600) * 1000,
      scope: j.scope || '',
    };
  if (j.error === 'invalid_grant') throw new SignedOut('Google signed you out.');
  throw new Error(
    j.error === 'invalid_client'
      ? 'Google does not know that client ID or secret. Check them and try again.'
      : 'Google did not finish the sign in. Try again.',
  );
}

export async function back(q) {
  if (!flow || flow.used || q.get('state') !== flow.state)
    return { ok: false, text: 'This is no longer open. Start again from Brok.' };
  const f = flow;
  f.used = true;
  const stop = text => {
    if (flow === f) finish(new Error(text));
    return { ok: false, text };
  };
  if (q.get('error') || !q.get('code'))
    return stop(
      q.get('error') === 'access_denied'
        ? 'You said no, so nothing was added.'
        : 'Google did not finish the sign in. Try again.',
    );
  try {
    const t = await token({
      grant_type: 'authorization_code',
      code: q.get('code'),
      redirect_uri: BACK,
      client_id: f.client.id,
      client_secret: f.client.secret,
      code_verifier: f.verifier,
    });
    if (t.scope && !t.scope.split(' ').includes(SCOPE))
      return stop(
        'The box for the files you pick was not ticked, so Brok cannot open them. Try again and tick it.',
      );
    const who = await (
      await fetch(at('www.googleapis.com') + '/drive/v3/about?fields=user(emailAddress)', {
        headers: { authorization: `Bearer ${t.access}` },
        signal: AbortSignal.timeout(20_000),
      })
    )
      .json()
      .catch(() => ({}));
    const email = who.user?.emailAddress;
    if (!email) return stop('Google did not say which account this is. Try again.');
    if (flow !== f) return { ok: false, text: 'You cancelled this in Brok.' };
    const old = VAULT.read(email);
    VAULT.write(email, { ...t, refresh: t.refresh || old?.refresh || '', client: f.client });
    const ids = String(q.get('picked_file_ids') || '')
      .split(',')
      .map(s => s.trim())
      .filter(s => /^[\w-]{10,120}$/.test(s));
    finish(null, { email, ids });
    return { ok: true, count: ids.length };
  } catch (e) {
    return stop(e.message);
  }
}

const renewing = new Map();
export async function access(email, stale = '') {
  const v = VAULT.read(email);
  if (!v) throw new SignedOut('Google signed you out.');
  if (v.access !== stale && v.until - 60_000 > Date.now()) return v.access;
  if (!v.refresh) throw new SignedOut('Google signed you out.');
  if (!renewing.has(email))
    renewing.set(
      email,
      token({
        grant_type: 'refresh_token',
        refresh_token: v.refresh,
        client_id: v.client.id,
        client_secret: v.client.secret,
      })
        .then(t => {
          VAULT.write(email, { ...VAULT.read(email), ...t });
          return t.access;
        })
        .finally(() => renewing.delete(email)),
    );
  return renewing.get(email);
}
export const has = email => {
  try {
    return !!VAULT.read(email);
  } catch {
    return true;
  }
};
export async function forget(email) {
  const v = VAULT.read(email);
  VAULT.remove(email);
  if (v)
    await fetch(at('oauth2.googleapis.com') + '/revoke', {
      method: 'POST',
      body: new URLSearchParams({ token: v.refresh || v.access }),
      signal: AbortSignal.timeout(10_000),
    }).catch(() => {});
}

export async function call(email, host, path, { method = 'GET', body, again = method === 'GET' } = {}) {
  let key = await access(email);
  for (let i = 0; ; i++) {
    let r;
    try {
      r = await fetch(at(host) + path, {
        method,
        headers: { authorization: `Bearer ${key}`, ...(body ? { 'content-type': 'application/json' } : {}) },
        ...(body ? { body: JSON.stringify(body) } : {}),
        signal: AbortSignal.timeout(30_000),
      });
    } catch {
      if (again && i < 2) {
        await new Promise(z => setTimeout(z, 800));
        continue;
      }
      throw new Error('Google could not be reached.');
    }
    if (r.status === 401 && i < 1) {
      key = await access(email, key);
      continue;
    }
    if ((r.status === 429 || r.status >= 500) && again && i < 3) {
      await new Promise(z => setTimeout(z, 700 * 2 ** i));
      continue;
    }
    if (r.ok) return r.status === 204 ? {} : r.json();
    const said = (await r.json().catch(() => null))?.error?.message || '';
    if (r.status === 401) throw new SignedOut('Google signed you out.');
    if (r.status === 403 && /has not been used|is disabled/.test(said))
      throw new Error(
        'One of the Google services is not switched on yet (Drive, Sheets, Docs or Slides). Switch it on where you made the client ID.',
      );
    if (r.status === 404 || r.status === 403)
      throw Object.assign(
        new Error('Google does not let Brok open that file. Pick it again in Settings, Google files.'),
        { gone: true },
      );
    throw new Error(said ? `Google said: ${said.slice(0, 300)}` : 'Google could not do that.');
  }
}
