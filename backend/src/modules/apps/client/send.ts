import * as SignIn from '../signIn/index.ts';
import { safeUrl } from '../signIn/net.ts';
import type { AppSession, ConnectedApp } from '../types.ts';
import { readAnswer } from './answer.ts';
import { dropped, post } from './post.ts';

export interface Call {
  method: string;
  params?: unknown;
  session?: AppSession | null;
  isNote?: boolean;
  isSafe: boolean;
}
interface Answered {
  result?: unknown;
  session: string;
}

const MOST_REFUSALS = 3;
const LONGEST_FAULT = 300;
const refusals = new Map<string, number>();
let lastId = 0;

const discard = (response: Response) => response.body?.cancel().catch(() => {});

function headersFor(bearer: string, session?: AppSession | null) {
  const headers: Record<string, string> = {
    'content-type': 'application/json',
    accept: 'application/json, text/event-stream',
  };
  if (bearer) headers.authorization = 'Bearer ' + bearer;
  if (session) {
    headers['mcp-protocol-version'] = session.version;
    if (session.id) headers['mcp-session-id'] = session.id;
  }
  return headers;
}

function countRefusal(appId: string) {
  const times = (refusals.get(appId) || 0) + 1;
  refusals.set(appId, times);
  if (times < MOST_REFUSALS) return new Error('It turned the sign in down just now. Try again in a minute.');
  refusals.delete(appId);
  return new SignIn.SignedOut('Signed out');
}

async function describeFault(response: Response) {
  const said = (await response.text().catch(() => '')).slice(0, LONGEST_FAULT);
  if (response.status === 403) return `Your account there is not allowed to do this. ${said}`;
  if (response.status === 429) return 'It is asking for a short pause. Try again in a minute.';
  return `It answered with error ${response.status}. ${said}`;
}

async function readResult(response: Response, id: number, isSafe: boolean): Promise<Answered> {
  const { result, error } = await readAnswer(response, id).catch((fault: Error) => {
    throw /^(The|It) /.test(fault.message) ? fault : dropped(isSafe);
  });
  if (error) throw new Error(error.message || 'It refused.');
  return { result, session: response.headers.get('mcp-session-id') || '' };
}

export async function send(app: ConnectedApp, call: Call, isRetry = false): Promise<Answered | null> {
  const { method, params, session, isNote = false, isSafe } = call;
  const id = isNote ? undefined : ++lastId;
  const bearer = app.open ? '' : await SignIn.token(app.id);
  const headers = headersFor(bearer, session);
  const body = JSON.stringify({ jsonrpc: '2.0', id, method, ...(params ? { params } : {}) });
  const response = await post(safeUrl(app.url), { method: 'POST', headers, body }, isSafe);
  if (response.status === 401) {
    discard(response);
    if (app.open) throw new SignIn.SignedOut('Signed out');
    if (isRetry) throw countRefusal(app.id);
    await SignIn.token(app.id, bearer);
    return send(app, call, true);
  }
  refusals.delete(app.id);
  if (response.status === 404 && session?.id) {
    discard(response);
    throw Object.assign(new Error('Session ended'), { ended: true });
  }
  if (isNote) {
    discard(response);
    return null;
  }
  if (!response.ok) throw new Error(await describeFault(response));
  return readResult(response, id!, isSafe);
}
