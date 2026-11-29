// backend: local server speaking Connect RPC (aiserver.v1.*)
// with the app's own protobuf schemas (loaded from the app bundle's proto.cjs).
import http from 'node:http';
import http2 from 'node:http2';
import net from 'node:net';
import { Duplex } from 'node:stream';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';

const pickBackupFile = () => new Promise(res => execFile('/usr/bin/osascript', ['-e', 'POSIX path of (choose file with prompt "Choose a Brok backup to restore" of type {"brokbackup", "public.data"})'],
  { timeout: 300_000 }, (e, out) => res(e ? null : String(out).trim() || null)));

const here = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const PROTO = process.env.BROK_PROTO || path.join(here, '../shell/app/dist/electron-main/proto.cjs');
export const pb = require(PROTO);
export const PORT = Number(process.env.BROK_PORT || 8799);
const LOG = process.env.BROK_LOG || path.join(here, 'calls.log');
const logStream = fs.createWriteStream(LOG, { flags: 'a' });
const log = (...a) => logStream.write(a.join(' ') + '\n');

// ---- service registry -------------------------------------------------------
const services = new Map(); // "aiserver.v1.X/Method" -> {svc, name, m}
for (const [k, v] of Object.entries(pb)) {
  if (v && typeof v === 'object' && typeof v.typeName === 'string' && v.methods) {
    for (const m of Object.values(v.methods)) services.set(`${v.typeName}/${m.name}`, { svc: v.typeName, m });
  }
}
const handlers = new Map(); // "Svc/Method" (short svc) -> async (req, ctx) => plain object | Message | AsyncIterable
export function handle(key, fn) { handlers.set(key, fn); }

// ---- auth -------------------------------------------------------------------
const b64u = b => Buffer.from(b).toString('base64url');
export const USER = { sub: 'user_brok_local', email: 'me@brok.local', name: 'Me' };
function mintJwt() {
  const now = Math.floor(Date.now() / 1000);
  return [b64u(JSON.stringify({ alg: 'none', typ: 'JWT' })),
    b64u(JSON.stringify({ sub: USER.sub, email: USER.email, iat: now, exp: now + 3600 * 24 * 365, iss: 'brok-local', aud: 'brok' })), 'sig'].join('.');
}
const tokens = () => { const a = mintJwt(), r = 'brok-refresh-' + crypto.randomUUID(); return { accessToken: a, refreshToken: r, access_token: a, refresh_token: r, token_type: 'Bearer', expires_in: 31536000, authId: USER.sub, email: USER.email }; };

// ---- connect helpers --------------------------------------------------------
function envelope(flags, buf) { const h = Buffer.alloc(5); h[0] = flags; h.writeUInt32BE(buf.length, 1); return Buffer.concat([h, buf]); }
function parseEnvelopes(buf) { const out = []; let i = 0; while (i + 5 <= buf.length) { const f = buf[i], n = buf.readUInt32BE(i + 1); out.push({ flags: f, data: buf.subarray(i + 5, i + 5 + n) }); i += 5 + n; } return out; }
const toMsg = (T, v) => (v instanceof T ? v : new T(v ?? {}));

async function serveRpc(req, res, body, key) {
  const ent = services.get(key);
  const ct = req.headers['content-type'] || '';
  const isJson = ct.includes('json');
  const streaming = ct.startsWith('application/connect+');
  if (!ent) { log('UNKNOWN', key); res.writeHead(404); return res.end(); }
  const { m } = ent;
  let input;
  try {
    const raw = streaming ? (parseEnvelopes(body)[0]?.data ?? Buffer.alloc(0)) : body;
    input = isJson ? m.I.fromJsonString(raw.toString() || '{}', { ignoreUnknownFields: true }) : m.I.fromBinary(raw);
  } catch (e) { input = new m.I(); log('DECODE-ERR', key, e.message); }
  const short = key.replace('aiserver.v1.', '');
  const fn = handlers.get(short);
  let reqJson = ''; try { reqJson = /Secret|Credential|Vault|Password|OnePassword/.test(short) ? '(redacted)' : JSON.stringify(input.toJson({ emitDefaultValues: false })).slice(0, 400); } catch {}
  log(new Date().toISOString(), fn ? 'H' : '-', short, m.kind, reqJson);
  const ctx = { req, auth: req.headers.authorization, signal: null };
  const enc = msg => (isJson ? Buffer.from(toMsg(m.O, msg).toJsonString()) : Buffer.from(toMsg(m.O, msg).toBinary()));
  try {
    if (!streaming) {
      const out = fn ? await fn(input, ctx) : {};
      res.writeHead(200, { 'content-type': isJson ? 'application/json' : 'application/proto' });
      return res.end(enc(out));
    }
    res.writeHead(200, { 'content-type': ct });
    const ac = new AbortController(); ctx.signal = ac.signal; res.on('close', () => ac.abort());
    if (fn) {
      const out = await fn(input, ctx);
      if (out && typeof out[Symbol.asyncIterator] === 'function') { for await (const msg of out) { if (ac.signal.aborted) break; res.write(envelope(0, enc(msg))); } }
      else if (out) res.write(envelope(0, enc(out)));
    }
    res.end(envelope(2, Buffer.from('{}')));
  } catch (e) {
    log('ERR', short, e.stack);
    const err = { code: e.connectCode || 'internal', message: String(e.message) };
    if (streaming) return res.end(envelope(2, Buffer.from(JSON.stringify({ error: err }))));
    res.writeHead(e.connectCode === 'permission_denied' ? 403 : 500, { 'content-type': 'application/json' }); res.end(JSON.stringify(err));
  }
}

// ---- http -------------------------------------------------------------------
const pendingLogins = new Set();
const html = s => `<!doctype html><meta charset=utf-8><title>Brok</title><body style="font:15px -apple-system;display:grid;place-items:center;height:90vh;background:#121212;color:#f5f5f5">${s}</body>`;

// Bidi Connect stream (dictation): read envelopes as they arrive, answer as we go.
async function serveStt(req, res) {
  const STT = await import('./stt.mjs');
  const { m } = services.get('aiserver.v1.AiService/StreamStt');
  res.writeHead(200, { 'content-type': 'application/connect+proto' });
  const send = msg => { if (!res.writableEnded) res.write(envelope(0, Buffer.from(new m.O(msg).toBinary()))); };
  const sess = STT.session(send);
  log(new Date().toISOString(), 'H', 'AiService/StreamStt', 3, '(bidi)');
  let buf = Buffer.alloc(0), ended = false;
  const finish = async cancelled => { if (ended) return; ended = true; await sess.finish(cancelled); if (!res.writableEnded) res.end(envelope(2, Buffer.from('{}'))); };
  req.on('data', c => {
    buf = Buffer.concat([buf, c]);
    while (buf.length >= 5) {
      const n = buf.readUInt32BE(1); if (buf.length < 5 + n) break;
      const flags = buf[0], data = buf.subarray(5, 5 + n); buf = buf.subarray(5 + n);
      if (flags & 2) continue; // end-of-stream marker from client
      const r = sess.feed(m.I.fromBinary(data));
      if (r) finish(r === 'cancel');
    }
  });
  req.on('end', () => finish(false));
  req.on('close', () => finish(false));
}

// Brok's own setup endpoints (local only; JSON POSTs need same-origin, so web pages can't drive them).
async function brokRoute(req, res, p, body) {
  const C = await import('./config.mjs');
  const json = (o, s = 200) => { res.writeHead(s, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
  const isPost = req.method === 'POST' && (req.headers['content-type'] || '').includes('application/json');
  const input = isPost ? JSON.parse(body.toString() || '{}') : {};
  try {
    if (p === '/brok/status') return json({ ...C.status(), box: await (await import('./box.mjs')).info() });
    if (p === '/brok/setup') { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); return res.end(fs.readFileSync(new URL('./setup.html', import.meta.url))); }
    if (p === '/brok/dropdown.js') { res.writeHead(200, { 'content-type': 'text/javascript; charset=utf-8' }); return res.end(fs.readFileSync(new URL('./dropdown.js', import.meta.url))); }
    if (p === '/brok/font.woff2') { const f = path.join(path.dirname(PROTO), '../renderer/assets/X-VF-C7NyO54W.woff2'); res.writeHead(fs.existsSync(f) ? 200 : 404, { 'content-type': 'font/woff2' }); return fs.existsSync(f) ? fs.createReadStream(f).pipe(res) : res.end(); }
    if (p.startsWith('/brok/box/')) log(new Date().toISOString(), 'BOX', req.url);
    if (p.startsWith('/brok/box/')) { const BX = await import('./box.mjs'); const id = new URL(req.url, 'http://x').searchParams.get('id') || '';
      const st = id ? await BX.status(id, p.endsWith('/ensureForeverBox')) : null; const ho = st && (await import('./handoff.mjs')).current(id);
      return json(st ? { agentId: id, ...st, ...(ho ? { handoff: ho } : {}) } : null); }
    if (p === '/brok/accounts') return json(await (await import('./accounts.mjs')).list());
    if (p === '/brok/bots') { const { db } = await import('./store.mjs'); const AC = await import('./accounts.mjs');
      return json({ defaultModel: C.get().botModel || '', main: db.settings.mainAgentId, accounts: await AC.choices(), bots: Object.values(db.agents).map(a => ({ id: a.id, name: a.name, purpose: a.purpose || '', color: a.avatarColor || '', model: a.model || '', account: a.account || '', access: a.access || '', notify: a.notify || 'all' })) }); }
    if (p === '/brok/bots-page') { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); return res.end(fs.readFileSync(new URL('./bots.html', import.meta.url))); }
    if (p === '/brok/backups') { const B = await import('./backup.mjs'); const { db } = await import('./store.mjs'); return json({ backups: B.list().map(({ path: _, ...b }) => b), last: db.lastAutoBackup || 0 }); }
    if (p === '/brok/soon') { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); return res.end(fs.readFileSync(new URL('./soon.html', import.meta.url))); }
    if (p === '/brok/backup-page') { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); return res.end(fs.readFileSync(new URL('./backup.html', import.meta.url))); }
    if (p === '/brok/inbox') { const IN = await import('./inbox.mjs'); const AT = await import('./attention.mjs'); return json({ items: IN.list(), needs: AT.listPending() }); }
    if (p === '/brok/brain') { const BR = await import('./brain.mjs'); return json(BR.graph()); }
    if (p === '/brok/brain/live') { const BR = await import('./brain.mjs'); const E = await import('./engine.mjs'); return json(BR.live(new URL(req.url, 'http://x').searchParams.get('since'), E.runningIds())); }
    if (p === '/brok/brain/ask') { const BR = await import('./brain.mjs'); return json(await BR.ask(input.q)); }
    if (p === '/brok/brain-page') { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); return res.end(fs.readFileSync(new URL('./brain.html', import.meta.url))); }
    if (p === '/brok/inbox-page') { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); return res.end(fs.readFileSync(new URL('./inbox.html', import.meta.url))); }
    if (p === '/brok/accounts-usage') return json(await (await import('./accounts.mjs')).usage());
    if (p === '/brok/providers') return json((await import('./apiagent.mjs')).PROVIDERS);
    if (p === '/brok/stt-token') return json({ token: await (await import('./elevenlabs.mjs')).realtimeToken().catch(() => '') });
    if (p === '/brok/alerts') return json({ alerts: (await import('./mcp.mjs')).recentAlerts(new URL(req.url, 'http://x').searchParams.get('after')), unread: (await import('./inbox.mjs')).unread() });
    if (p === '/brok/pending') return json({ pending: [...(await import('./attention.mjs')).listPending(), ...(await import('./memory.mjs')).pendingItems()] });
    if (!isPost) return json({ error: 'POST json only' }, 405);
    if (p === '/brok/command') return json(await (await import('./polish.mjs')).command(input).catch(() => ({ text: null })));
    if (p === '/brok/polish') return json(await (await import('./polish.mjs')).polish(input).catch(() => ({ text: null })));
    if (p.startsWith('/brok/backup/')) { const B = await import('./backup.mjs'); const op = p.slice(13);
      if (op === 'export') { const r = await B.exportTo(input.pass); execFile('/usr/bin/open', ['-R', r.file]); return json({ name: path.basename(r.file), bytes: r.bytes }); }
      if (op === 'now') { const r = await B.autoBackup(); return json({ name: path.basename(r.file), bytes: r.bytes }); }
      if (op === 'restore-auto') return json(await B.restore({ file: input.name, auto: true }));
      if (op === 'restore-file') { const f = await pickBackupFile(); if (!f) return json({ cancelled: true }); return json(await B.restore({ file: f, pass: input.pass })); }
      if (op === 'import-memories') { const { db } = await import('./store.mjs'); return json(B.importMemories(input.text, db.settings.mainAgentId)); }
      return json({ error: 'unknown' }, 404); }
    if (p === '/brok/inbox/read') { (await import('./inbox.mjs')).markRead(input.id); return json({ ok: true }); }
    if (p === '/brok/inbox/clear') { (await import('./inbox.mjs')).clear(input.section); return json({ ok: true }); }
    if (p === '/brok/bots/set' && input.defaultModel !== undefined) { const E = await import('./engine.mjs'); if (input.defaultModel && !E.MODELS.includes(input.defaultModel)) return json({ error: 'Unknown model' }, 400); C.set({ botModel: input.defaultModel || '' }); return json({ ok: true }); }
    if (p === '/brok/bots/set') { const { db, save } = await import('./store.mjs'); const E = await import('./engine.mjs'); const a = db.agents[input.id];
      if (!a) return json({ error: 'No such bot' }, 404);
      if (input.model !== undefined && input.model && !E.MODELS.includes(input.model)) return json({ error: 'Unknown model' }, 400);
      if (input.account !== undefined) { try { await (await import('./accounts.mjs')).setBot(a.id, input.account); } catch (e) { return json({ error: e.message }, 400); } }
      if (input.model !== undefined) a.model = input.model || undefined;
      if (input.notify !== undefined) { if (input.notify && !['all', 'important', 'mute'].includes(input.notify)) return json({ error: 'Unknown setting' }, 400); a.notify = input.notify && input.notify !== 'all' ? input.notify : undefined; }
      if (input.access !== undefined) { if (input.access && !E.ACCESS.includes(input.access)) return json({ error: 'Unknown access' }, 400); a.access = input.access || undefined; }
      a.updatedAtMs = Date.now(); save(); return json({ ok: true }); }
    if (p.startsWith('/brok/accounts/')) { const AC = await import('./accounts.mjs'); const op = p.slice(15);
      if (op === 'add') return json({ id: AC.add() });
      if (op === 'add-key') return json({ id: await AC.addKey(input.key, input.label) });
      if (op === 'cancel') { AC.cancelSignIn(input.id); return json({ ok: true }); }
      if (op === 'select') return json(await AC.select(input.id));
      if (op === 'remove') { await AC.remove(input.id); return json({ ok: true }); }
      if (op === 'rename') { AC.rename(input.id, input.label); return json({ ok: true }); }
      return json({ error: 'unknown' }, 404); }
    if (p === '/brok/wake') return json({ started: (await import('./routines.mjs')).wake() });
    if (p === '/brok/memory') return json({ ok: (await import('./memory.mjs')).resolve(input.id, !!input.keep) });
    if (p === '/brok/approve') return json({ ok: (await import('./approvals.mjs')).resolve(input.requestId, Number(input.resolution) || 1) });
    if (p === '/brok/models') {
      const key = input.key || (input.provider === C.get().apiProvider ? C.get().apiKey : '');
      return json({ models: await (await import('./apiagent.mjs')).listModels({ provider: input.provider, key, baseUrl: input.baseUrl || C.get().apiBaseUrl }) });
    }
    if (p === '/brok/box-build') return json((await import('./box.mjs')).buildImage());
    if (p === '/brok/voice-check') return json(await (await import('./elevenlabs.mjs')).check(input.key || C.get().elevenLabsKey));
    if (p === '/brok/config') {
      const allowed = ['agentMode', 'maxParallel', 'setupDone', 'apiProvider', 'apiBaseUrl', 'apiModel', 'apiKey', 'elevenLabsKey', 'elevenLabsVoiceId', 'boxes', 'useChrome'];
      C.set(Object.fromEntries(Object.entries(input).filter(([k, v]) => allowed.includes(k) && v !== '' && v != null)));
      if (input.useChrome === false) C.set({ useChrome: false });
      if ('boxes' in input) (await import('./box.mjs')).available.reset?.();
      return json(C.status());
    }
    json({ error: 'not found' }, 404);
  } catch (e) { json({ error: e.message }, 400); }
}

function onRequest(req, res) {
  if (req.url.startsWith('/aiserver.v1.AiService/StreamStt')) return serveStt(req, res);
  const chunks = []; req.on('data', c => chunks.push(c)); req.on('end', async () => {
    const body = Buffer.concat(chunks);
    const url = new URL(req.url, `http://${req.headers.host}`);
    const p = url.pathname;
    if (p.startsWith('/aiserver.v1.')) return serveRpc(req, res, body, p.slice(1));
    if (p === '/dev/append' && process.env.BROK_DEV) { const T = await import('./transcript.mjs'); const o = JSON.parse(body.toString()); const row = T.append(o.agentId, o.entry); res.writeHead(200); return res.end(JSON.stringify({ seq: row.seq })); }
    if (p.startsWith('/upload/') && req.method === 'PUT') { const F = await import('./files.mjs'); const ok = F.put(p.slice(8), body); res.writeHead(ok ? 200 : 404, { etag: '"brok"' }); return res.end(); }
    if (p.startsWith('/files/')) { const F = await import('./files.mjs'); const f = F.servedPath(p.split('/')[2]); if (!f) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'content-type': F.mime(f), 'access-control-allow-origin': '*' }); return fs.createReadStream(f).pipe(res); }
    if (p.startsWith('/brok/')) return brokRoute(req, res, p, body);
    if (p.startsWith('/mcp/')) return (await import('./mcp.mjs')).handleMcp(req, res, body, p.slice(5));
    log(new Date().toISOString(), 'HTTP', req.method, p + url.search);
    const json = (o, s = 200) => { res.writeHead(s, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
    if (p === '/loginDeepControl') { pendingLogins.add(url.searchParams.get('uuid')); res.writeHead(200, { 'content-type': 'text/html' }); return res.end(html('Signed in to Brok. You can close this tab.')); }
    if (p === '/auth/poll') return json(tokens()); // local, single-user: every poll succeeds
    if (p === '/auth/exchange_user_api_key' || p === '/oauth/token' || p === '/oauth2/token' || p === '/auth/cursor_dev_session_token') return json(tokens());
    if (p === '/auth/logout') return json({});
    if (p.startsWith('/api/')) return json({});
    res.writeHead(200, { 'content-type': 'text/html' }); res.end(html('Brok local server'));
  });
}

// One port, two protocols: HTTP/2 cleartext (prior knowledge, used by the app for streaming) and HTTP/1.1.
const h1 = http.createServer(onRequest);
const h2 = http2.createServer({}, onRequest);
const server = net.createServer(sock => {
  sock.once('data', first => {
    if (first.subarray(0, 3).toString() !== 'PRI') { sock.pause(); sock.unshift(first); h1.emit('connection', sock); sock.resume(); return; }
    // http2 reads the native handle directly, so give it a JS duplex that replays the sniffed bytes
    const d = new Duplex({ read() { sock.resume(); }, write(c, e, cb) { sock.write(c, cb); }, final(cb) { sock.end(); cb(); }, destroy(err, cb) { sock.destroy(err); cb(err); } });
    d.push(first);
    sock.on('data', c => { if (!d.push(c)) sock.pause(); });
    sock.on('end', () => d.push(null)); sock.on('error', e => d.destroy(e)); sock.on('close', () => d.destroy());
    h2.emit('connection', d);
  });
});

export async function start() {
  await import('./handlers.mjs');
  server.listen(PORT, '127.0.0.1', () => console.log(`brok-backend on :${PORT} (${services.size} methods, ${handlers.size} handled)`));
}
if (process.argv[1] === fileURLToPath(import.meta.url)) start();
