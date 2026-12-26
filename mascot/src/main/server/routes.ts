import type { IncomingMessage, ServerResponse } from 'node:http';
import { serveAppleApps } from '../calendar/index.ts';
import { serveFocus } from '../focus/index.ts';
import { answerNothing } from '../lib/http.ts';
import { serveHands } from '../macWork/index.ts';
import { serveMail } from '../mail/index.ts';
import { serveMessages } from '../messages/index.ts';
import { serveNotice } from '../notices/index.ts';
import { servePage } from '../pages/index.ts';
import { serveOpenPermission, servePermissions } from '../permissions/index.ts';
import { serveGrab, servePick } from '../pointing/index.ts';
import { serveScreen } from '../screen/index.ts';
import { servePrefs, serveSound, serveTour } from './small.ts';

export type Serve = (url: URL, request: IncomingMessage, response: ServerResponse) => unknown;

const ANY_METHOD = new Map<string, Serve>([
  ['/messages', serveMessages],
  ['/permissions', servePermissions],
  ['/focus', serveFocus],
  ['/screen', serveScreen],
]);
const ONLY_POST = new Map<string, Serve>([
  ['/page', servePage],
  ['/page/signin', servePage],
  ['/page/check', servePage],
  ['/page/save', servePage],
  ['/pim', serveAppleApps],
  ['/hands', serveHands],
  ['/permissions/open', serveOpenPermission],
  ['/sound', serveSound],
  ['/prefs', servePrefs],
  ['/grab', serveGrab],
  ['/tour', serveTour],
  ['/pick', servePick],
  ['/notice', serveNotice],
]);

const serveNothing: Serve = (_url, _request, response) => answerNothing(response, 404);

export function findRoute(pathname: string, method = ''): Serve {
  if (pathname.startsWith('/mail')) return serveMail;
  const route = ANY_METHOD.get(pathname) ?? (method === 'POST' ? ONLY_POST.get(pathname) : undefined);
  return route ?? serveNothing;
}
