import http from 'node:http';
import type { IncomingMessage } from 'node:http';
import { addressOf } from '../../lib/address.ts';
import * as Guard from '../../lib/guard.ts';
import { sendJson } from '../../lib/reply.ts';
import * as Routines from '../routines/index.ts';
import { askBot, listBots } from './bots.ts';
import * as Chat from './chat.ts';
import { callerOf } from './keys.ts';
import { webhook } from './webhooks.ts';
import type { Reply, Rooms, Workers } from './types.ts';

const LARGEST_BODY = 256 * 1024;
const WEBHOOK = /^\/hooks\/([\w-]+)$/;
const BOT = /^\/bots\/([^/]+)(?:\/(messages|interrupt|status))?$/;

async function answerTo(req: IncomingMessage, url: URL, body: Buffer): Promise<Reply> {
  if (url.pathname === '/health') return { status: 200, body: { ok: true } };
  const hook = url.pathname.match(WEBHOOK);
  if (hook) return webhook(hook[1]!, req, url, body);
  const caller = callerOf(req, url);
  if (!caller) return { status: 401, body: { error: 'unauthorised' } };
  if (url.pathname === '/bots' && req.method === 'GET') return listBots(caller);
  const bot = url.pathname.match(BOT);
  if (!bot) return { status: 404, body: { error: 'not found' } };
  return askBot({ name: decodeURIComponent(bot[1]!), wish: bot[2] || 'status' }, { req, url, body, caller });
}

export function start(engine: Workers, rooms: Rooms) {
  Chat.connect(engine, rooms);
  const server = http.createServer((req, res) => {
    const url = addressOf(req);
    if (!url || !Guard.allowed(req)) return Guard.deny(res);
    const parts: Buffer[] = [];
    let size = 0;
    req.on('data', (part: Buffer) => {
      size += part.length;
      if (size > LARGEST_BODY) {
        res.writeHead(413);
        res.end();
        req.destroy();
      } else parts.push(part);
    });
    req.on('end', () =>
      answerTo(req, url, Buffer.concat(parts))
        .then(reply => sendJson(res, reply.body, reply.status))
        .catch((error: Error) => {
          if (!res.headersSent) sendJson(res, { error: error.message }, 500);
        }),
    );
  });
  server.on('error', error => console.error('gateway', error.message));
  server.listen(Routines.HOOK_PORT, '127.0.0.1');
}
