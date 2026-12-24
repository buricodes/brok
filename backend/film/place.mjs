import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import * as Files from '../files.mjs';
import * as Platform from '../platform.mjs';
import * as WebRead from '../webread.mjs';
import { FilmStopped } from './words.mjs';

const LOCAL_HOSTS = ['localhost', '127.0.0.1', '0.0.0.0', '[::1]'];
const COMPUTER_PORTS = [5900, 6080, 9222, 9223];
const brokPorts = () =>
  [8798, 8799, 8800, process.env.BROK_PORT, process.env.BROK_HOOK_PORT].map(Number).filter(Boolean);

const WEB_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.wasm': 'application/wasm',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
};
const headersFor = file => {
  const type = WEB_TYPES[path.extname(file).toLowerCase()];
  return { 'cache-control': 'no-store', ...(type ? { 'content-type': type } : {}) };
};

function insideFolder(root, asked) {
  let relative;
  try {
    relative = decodeURIComponent(asked);
  } catch {
    return null;
  }
  if (relative.split('/').some(part => part.startsWith('.'))) return null;
  let file = path.join(root, relative);
  if (!fs.existsSync(file)) return null;
  if (fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
  if (!fs.existsSync(file)) return null;
  const real = fs.realpathSync(file);
  return real.startsWith(root + path.sep) && fs.statSync(real).isFile() ? real : null;
}

export async function serveFolder(root) {
  const server = http.createServer((request, response) => {
    const file = insideFolder(root, new URL(request.url, 'http://localhost').pathname);
    if (file) return Files.stream(request, response, file, headersFor(file));
    response.writeHead(404, { 'content-type': 'text/plain' });
    response.end('Not found');
  });
  await new Promise((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve));
  return {
    port: server.address().port,
    close() {
      server.close();
      server.closeAllConnections();
    },
  };
}

async function locateFile(agentId, given) {
  const { touchesSecret } = await import('../approvals.mjs');
  const folder = path.join(Platform.DATA, 'bots', agentId);
  const file = path.resolve(folder, String(given).replace(/^~(?=\/)/, Platform.HOME));
  if (!/\.html?$/i.test(file) || !fs.existsSync(file))
    throw new Error(`There is no web page at ${given}. Pass the full path of an .html file, or use url.`);
  const real = fs.realpathSync(file);
  const root = path.dirname(real);
  const tooWide = [Platform.HOME, Platform.DATA, path.parse(root).root].some(
    each => each === root || each.startsWith(root + path.sep),
  );
  if (tooWide) throw new Error('Put the page in its own folder first, so only that folder is used.');
  if ([file, real, root].some(each => touchesSecret(agentId, 'Read', { file_path: each })))
    throw new Error('That folder holds passwords or keys, so it cannot be filmed.');
  return { real, root };
}

async function openLocal(computer, ports) {
  const closers = [];
  for (const port of ports) {
    if (brokPorts().includes(port) || COMPUTER_PORTS.includes(port))
      throw new Error(`Port ${port} belongs to Brok, so it cannot be filmed.`);
    if (!(await computer.isListening(port))) closers.push(await computer.openTunnel(port));
  }
  return () => Promise.all(closers.map(close => close()));
}

export function readAddress(given) {
  const text = String(given).trim();
  let link = null;
  try {
    link = new URL(/^[a-z]+:\/\//i.test(text) ? text : `http://${text}`);
  } catch {}
  if (link && /^https?:$/.test(link.protocol) && LOCAL_HOSTS.includes(link.hostname)) {
    const port = Number(link.port) || (link.protocol === 'https:' ? 443 : 80);
    link.hostname = 'localhost';
    return { link: link.href, port };
  }
  return { link: WebRead.clean(text).href, port: 0 };
}

export async function openPlace(computer, agentId, { url, file, also_ports: more }) {
  if (file) {
    const { real, root } = await locateFile(agentId, file);
    const site = await serveFolder(root);
    const closeTunnels = await openLocal(computer, [site.port]).catch(error => {
      site.close();
      throw error;
    });
    return {
      url: `http://localhost:${site.port}/${encodeURIComponent(path.basename(real))}`,
      open: { path: real },
      close: () => Promise.all([closeTunnels(), site.close()]),
    };
  }
  if (!url) throw new Error('Pass url (where the page runs) or file (the path of an .html file).');
  const { link, port } = readAddress(url);
  const others = []
    .concat(more || [])
    .map(Number)
    .filter(each => each > 0 && each < 65_536);
  const close = await openLocal(computer, port ? [...new Set([port, ...others])] : []);
  return { url: link, open: { url: link }, close, isLocal: !!port };
}

export function checkAnswer(answer, place) {
  if (!answer.errorText) return;
  const where = place.open.url || path.basename(place.open.path);
  throw new FilmStopped(
    'The page did not open',
    `${where} did not open (${answer.errorText}). If it is a local server, make sure it is still running.`,
  );
}
