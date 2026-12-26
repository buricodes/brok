import type { IncomingMessage, ServerResponse } from 'node:http';
import * as WebApp from './window/index.ts';
import * as Accounts from '../modules/accounts/routes.ts';
import * as Backup from '../modules/backup/routes.ts';
import * as Bots from '../modules/bots/routes.ts';
import * as Brain from '../modules/memory/routes.ts';
import * as Day from '../modules/day/routes.ts';
import * as Inbox from '../modules/inbox/routes.ts';
import * as Notch from '../modules/notch/routes.ts';
import * as Plugins from '../modules/plugins/routes.ts';
import * as Send from '../modules/send/routes.ts';
import * as Settings from '../modules/settings/routes.ts';
import * as SignedIn from '../modules/logins/routes.ts';
import * as Talks from '../modules/talks/routes.ts';
import * as Voice from '../modules/voice/routes.ts';
import { ANSWERED, sendJson } from '../lib/reply.ts';
import type { Refusal } from '../lib/reply.ts';

interface Asked {
  input: never;
  query: URLSearchParams;
  req: IncomingMessage;
  res: ServerResponse;
  path: string;
}
type Route = (asked: Asked) => unknown;
type RouteTable = Record<string, Route>;

const SUBJECTS = [Accounts, Backup, Bots, Brain, Day, Inbox, Notch, Plugins, Send, Settings, Talks, Voice];
const SIGNED_IN: RouteTable = SignedIn.gets;
const OPEN: RouteTable = Object.assign({}, ...SUBJECTS.map(subject => subject.open));
const POSTS: RouteTable = Object.assign({}, ...SUBJECTS.map(subject => subject.posts));

function routeFor(
  path: string,
  { method, isPost }: { method?: string; isPost: boolean },
): Route | null | undefined {
  if (path.startsWith('/brok/box/')) return Bots.computerOf;
  if (method === 'GET' && Object.hasOwn(SIGNED_IN, path)) return SIGNED_IN[path];
  if (Object.hasOwn(OPEN, path)) return OPEN[path];
  return isPost && Object.hasOwn(POSTS, path) ? POSTS[path] : null;
}

export async function serve(req: IncomingMessage, res: ServerResponse, path: string, body: Buffer) {
  const isPost = req.method === 'POST' && (req.headers['content-type'] || '').includes('application/json');
  try {
    const input = isPost ? JSON.parse(body.toString() || '{}') : {};
    if (path === '/brok/app' || path.startsWith('/brok/app/') || WebApp.isPageFile(path))
      return await WebApp.route(req, res, path, input, isPost);
    const run = routeFor(path, { method: req.method, isPost });
    if (!run) return sendJson(res, { error: isPost ? 'not found' : 'POST json only' }, isPost ? 404 : 405);
    const query = new URL(req.url!, 'http://localhost').searchParams;
    const answer = await run({ input: input as never, query, req, res, path });
    if (answer !== ANSWERED) sendJson(res, answer);
  } catch (error) {
    if (!res.headersSent)
      sendJson(res, { error: (error as Refusal).message }, (error as Refusal).status || 400);
  }
}
