import type { IncomingMessage, ServerResponse } from 'node:http';
import { addressOf } from '../lib/address.ts';
import * as Files from '../lib/files.ts';
import * as Guard from '../lib/guard.ts';
import { log, serveRpc } from '../lib/rpc.ts';
import * as Transcript from '../lib/transcript.ts';
import * as MacControl from '../modules/mac/index.ts';
import * as Browser from '../modules/browser/index.ts';
import * as Privacy from '../modules/privacy/index.ts';
import * as Tools from '../modules/tools/index.ts';
import * as Routes from './routes.ts';

export interface OldApp {
  early: (req: IncomingMessage, res: ServerResponse) => unknown;
  route: (
    req: IncomingMessage,
    res: ServerResponse,
    path: string,
    body: Buffer,
    url: URL,
  ) => Promise<unknown>;
}

const HOME = `<!doctype html><meta charset=utf-8><title>Brok</title><body style="font:15px -apple-system;display:grid;place-items:center;height:90vh;background:#121212;color:#f5f5f5">Brok local server</body>`;
const HAS_ITS_OWN_KEY = /^\/(mcp|files|upload)\/[^/]|^\/brok\/(apps|google)\/back\?/;
const SIGN_IN_RETURN = /^\/brok\/(apps|google)\/back\?/;

const FRAMED_BY_BROK = "frame-ancestors 'self'";

let oldApp: OldApp | null = null;
export const useOldApp = (app: OldApp | null) => {
  oldApp = app;
};

function isAllowed(req: IncomingMessage, { pathname, search }: URL) {
  const mayEnter = HAS_ITS_OWN_KEY.test(pathname + search)
    ? Guard.allowed(req, { openFiles: pathname.startsWith('/files/') })
    : Guard.fromBrok(req);
  if (!mayEnter) return false;
  const isBrowserDuringMacJob = MacControl.progress() && Guard.fromBrowser(req);
  return !isBrowserDuringMacJob || SIGN_IN_RETURN.test(pathname + search);
}

function addRow(res: ServerResponse, body: Buffer) {
  const { agentId, entry } = JSON.parse(body.toString());
  const row = Transcript.append(agentId, entry);
  res.writeHead(200);
  res.end(JSON.stringify({ seq: row.seq }));
}
function takeUpload(res: ServerResponse, token: string, body: Buffer) {
  res.writeHead(Files.put(token, body) ? 200 : 404, { etag: '"brok"' });
  res.end();
}
function sendServedFile(req: IncomingMessage, res: ServerResponse, token = '') {
  const file = Files.servedPath(token);
  if (file) return Files.stream(req, res, file, { 'access-control-allow-origin': '*' });
  res.writeHead(404);
  res.end();
}

function lookFirst(req: IncomingMessage, res: ServerResponse, body: Buffer, path: string) {
  const agentId = Tools.lookerWith(Privacy.botTokenIn(path.slice('/mcp/'.length)));
  if (agentId) return Privacy.answerLook(agentId, res, body);
  res.writeHead(404);
  res.end();
}

const isJson = ({ method, headers }: IncomingMessage) =>
  method === 'POST' && String(headers['content-type'] || '').includes('application/json');

async function answer(req: IncomingMessage, res: ServerResponse, body: Buffer, url: URL) {
  const path = url.pathname;
  if (path.startsWith('/rpc/') && isJson(req)) return serveRpc(res, body, path.slice('/rpc/'.length));
  if (oldApp && (await oldApp.route(req, res, path, body, url))) return;
  if (path === '/dev/append' && process.env.BROK_DEV) return addRow(res, body);
  if (path.startsWith('/upload/') && req.method === 'PUT')
    return takeUpload(res, path.slice('/upload/'.length), body);
  if (path.startsWith('/files/')) return sendServedFile(req, res, path.split('/')[2]);
  if (path.startsWith('/brok/')) return Routes.serve(req, res, path, body);
  if (path.startsWith('/mcp/') && Privacy.isLookPath(path)) return lookFirst(req, res, body, path);
  if (path.startsWith('/mcp/') && Browser.isBrowserPath(path))
    return Browser.handleBrowser(req, res, body, path.slice('/mcp/'.length));
  if (path.startsWith('/mcp/')) return Tools.handleMcp(req, res, body, path.slice('/mcp/'.length));
  log(new Date().toISOString(), 'HTTP', req.method, path);
  res.writeHead(200, { 'content-type': 'text/html' });
  res.end(HOME);
}

function refuseWith(res: ServerResponse, status: number) {
  if (!res.headersSent) res.writeHead(status);
  res.end();
}
function isStranger(path: string) {
  const [, kind, token = ''] = path.split('/');
  if (kind === 'upload') return !Files.isExpected(token);
  return kind === 'mcp' && !Tools.botWith(token) && !Tools.lookerWith(token);
}

function failed(req: IncomingMessage, res: ServerResponse, error: Error) {
  console.error('request failed', req.method, req.url?.split('?')[0], error.message);
  refuseWith(res, 500);
}

export function onRequest(req: IncomingMessage, res: ServerResponse) {
  const url = addressOf(req);
  if (!url || !isAllowed(req, url)) return Guard.deny(res);
  if (isStranger(url.pathname)) return refuseWith(res, 404);
  res.setHeader('content-security-policy', FRAMED_BY_BROK);
  if (oldApp?.early(req, res)) return;
  const parts: Buffer[] = [];
  req.on('data', (part: Buffer) => parts.push(part));
  req.on('end', () =>
    answer(req, res, Buffer.concat(parts), url).catch((error: Error) => failed(req, res, error)),
  );
}
