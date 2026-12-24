import * as WebApp from '../webapp.mjs';
import * as Accounts from './accounts.mjs';
import * as Backup from './backup.mjs';
import * as Bots from './bots.mjs';
import * as Brain from './brain.mjs';
import * as Day from './day.mjs';
import * as Inbox from './inbox.mjs';
import * as Notch from './notch.mjs';
import * as Plugins from './plugins.mjs';
import * as Send from './send.mjs';
import * as Settings from './settings.mjs';
import * as SignedIn from './signedin.mjs';
import * as Voice from './voice.mjs';
import { ANSWERED, sendJson } from './reply.mjs';

const SUBJECTS = [Accounts, Backup, Bots, Brain, Day, Inbox, Notch, Plugins, Send, Settings, Voice];
export const OPEN = Object.assign({}, ...SUBJECTS.map(subject => subject.open));
export const POSTS = Object.assign({}, ...SUBJECTS.map(subject => subject.posts));

function routeFor(path, { method, isPost }) {
  if (path.startsWith('/brok/box/')) return Bots.computerOf;
  if (method === 'GET' && Object.hasOwn(SignedIn.gets, path)) return SignedIn.gets[path];
  if (Object.hasOwn(OPEN, path)) return OPEN[path];
  return isPost && Object.hasOwn(POSTS, path) ? POSTS[path] : null;
}

export async function serve(req, res, path, body) {
  const isPost = req.method === 'POST' && (req.headers['content-type'] || '').includes('application/json');
  try {
    const input = isPost ? JSON.parse(body.toString() || '{}') : {};
    if (path === '/brok/app' || path.startsWith('/brok/app/') || WebApp.isPageFile(path))
      return await WebApp.route(req, res, path, input, isPost);
    const run = routeFor(path, { method: req.method, isPost });
    if (!run) return sendJson(res, { error: isPost ? 'not found' : 'POST json only' }, isPost ? 404 : 405);
    const query = new URL(req.url, 'http://localhost').searchParams;
    const answer = await run({ input, query, req, res, path });
    if (answer !== ANSWERED) sendJson(res, answer);
  } catch (error) {
    if (!res.headersSent) sendJson(res, { error: error.message }, error.status || 400);
  }
}
