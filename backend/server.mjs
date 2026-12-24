import http from 'node:http';
import http2 from 'node:http2';
import net from 'node:net';
import { Duplex } from 'node:stream';
import { fileURLToPath } from 'node:url';
import * as Guard from './guard.mjs';
import * as MacControl from './mac.mjs';
import { handlerCount, log, PORT, serveRpc } from './rpc.mjs';

const HOME = `<!doctype html><meta charset=utf-8><title>Brok</title><body style="font:15px -apple-system;display:grid;place-items:center;height:90vh;background:#121212;color:#f5f5f5">Brok local server</body>`;
let COMPAT = null;
let routes = null;

function onRequest(req, res) {
  if (!Guard.allowed(req, { openFiles: req.url.startsWith('/files/') })) return Guard.deny(res);
  if (MacControl.progress() && Guard.fromBrowser(req) && !/^\/brok\/(apps|google)\/back\?/.test(req.url))
    return Guard.deny(res);
  if (COMPAT?.early(req, res)) return;
  const chunks = [];
  req.on('data', c => chunks.push(c));
  req.on('end', async () => {
    const body = Buffer.concat(chunks);
    const url = new URL(req.url, `http://${req.headers.host}`);
    const p = url.pathname;
    if (p.startsWith('/rpc/') && req.method === 'POST') return serveRpc(res, body, p.slice(5));
    if (COMPAT && (await COMPAT.route(req, res, p, body, url))) return;
    if (p === '/dev/append' && process.env.BROK_DEV) {
      const Transcript = await import('./transcript.mjs');
      const o = JSON.parse(body.toString());
      const row = Transcript.append(o.agentId, o.entry);
      res.writeHead(200);
      return res.end(JSON.stringify({ seq: row.seq }));
    }
    if (p.startsWith('/upload/') && req.method === 'PUT') {
      const Files = await import('./files.mjs');
      const ok = Files.put(p.slice(8), body);
      res.writeHead(ok ? 200 : 404, { etag: '"brok"' });
      return res.end();
    }
    if (p.startsWith('/files/')) {
      const Files = await import('./files.mjs');
      const f = Files.servedPath(p.split('/')[2]);
      if (!f) {
        res.writeHead(404);
        return res.end();
      }
      return Files.stream(req, res, f, { 'access-control-allow-origin': '*' });
    }
    if (p.startsWith('/brok/')) return routes.serve(req, res, p, body);
    if (p.startsWith('/mcp/')) return (await import('./mcp.mjs')).handleMcp(req, res, body, p.slice(5));
    log(new Date().toISOString(), 'HTTP', req.method, p + url.search);
    res.writeHead(200, { 'content-type': 'text/html' });
    res.end(HOME);
  });
}

// One port, two protocols: HTTP/2 cleartext (prior knowledge, used by the app for streaming) and HTTP/1.1.
const h1 = http.createServer(onRequest);
h1.on('upgrade', (req, sock, head) =>
  import(req.url.startsWith('/brok/meet-live') ? './meetlive.mjs' : './deepgram.mjs')
    .then(D => D.upgrade(req, sock, head))
    .catch(() => sock.destroy()),
);
const h2 = http2.createServer({}, onRequest);
const server = net.createServer(sock => {
  sock.once('data', first => {
    if (first.subarray(0, 3).toString() !== 'PRI') {
      sock.pause();
      sock.unshift(first);
      h1.emit('connection', sock);
      sock.resume();
      return;
    }
    // http2 reads the native handle directly, so give it a JS duplex that replays the sniffed bytes
    const d = new Duplex({
      read() {
        sock.resume();
      },
      write(c, e, cb) {
        sock.write(c, cb);
      },
      final(cb) {
        sock.end();
        cb();
      },
      destroy(err, cb) {
        sock.destroy(err);
        cb(err);
      },
    });
    d.push(first);
    sock.on('data', c => {
      if (!d.push(c)) sock.pause();
    });
    sock.on('end', () => d.push(null));
    sock.on('error', e => d.destroy(e));
    sock.on('close', () => d.destroy());
    h2.emit('connection', d);
  });
});

export async function start() {
  await import('./handlers.mjs');
  routes = await import('./routes/index.mjs');
  (await import('./updates.mjs')).start();
  (await import('./brief.mjs')).start();
  (await import('./meetops.mjs')).recover();
  COMPAT = await import('./compat/index.mjs')
    .then(m => m.install())
    .catch(e => (e.code === 'ERR_MODULE_NOT_FOUND' ? null : (console.error(e), null)));
  server.listen(PORT, '127.0.0.1', () =>
    console.log(`brok-backend on :${PORT} (${handlerCount()} handlers)`),
  );
}
if (process.argv[1] === fileURLToPath(import.meta.url)) start();
