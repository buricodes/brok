import { PROTOCOL } from '../signIn/net.ts';
import type { AppSession, AppTool, ConnectedApp, Greeting, ToolAnswer, ToolPage } from '../types.ts';
import { send } from './send.ts';

const LIST_STAYS_FRESH_MS = 10 * 60_000;
const MOST_PAGES = 20;
const sessions = new Map<string, AppSession>();
const starting = new Map<string, Promise<AppSession>>();
const lists = new Map<string, { at: number; tools: AppTool[] }>();

export function drop(id: string) {
  sessions.delete(id);
  lists.delete(id);
}

async function openSession(app: ConnectedApp) {
  const params = {
    protocolVersion: PROTOCOL,
    capabilities: {},
    clientInfo: { name: 'Brok', version: '1.0' },
  };
  const answer = (await send(app, { method: 'initialize', params, isSafe: true }))!;
  const greeting = answer.result as Greeting | undefined;
  const session: AppSession = {
    id: answer.session,
    version: greeting?.protocolVersion || PROTOCOL,
    name: greeting?.serverInfo?.title || greeting?.serverInfo?.name || '',
  };
  await send(app, { method: 'notifications/initialized', session, isNote: true, isSafe: true });
  sessions.set(app.id, session);
  return session;
}

export async function hello(app: ConnectedApp): Promise<AppSession> {
  const session = sessions.get(app.id);
  if (session) return session;
  if (!starting.has(app.id))
    starting.set(
      app.id,
      openSession(app).finally(() => starting.delete(app.id)),
    );
  return starting.get(app.id)!;
}

async function ask(app: ConnectedApp, method: string, params: unknown, isSafe: boolean): Promise<unknown> {
  const askOnce = async () => {
    await hello(app);
    const answer = await send(app, { method, params, session: sessions.get(app.id), isSafe });
    return answer!.result;
  };
  try {
    return await askOnce();
  } catch (error) {
    if (!(error as { ended?: boolean }).ended) throw error;
    sessions.delete(app.id);
    return askOnce();
  }
}

export async function tools(app: ConnectedApp): Promise<AppTool[]> {
  const kept = lists.get(app.id);
  if (kept && Date.now() - kept.at < LIST_STAYS_FRESH_MS) return kept.tools;
  const found: AppTool[] = [];
  let cursor: string | undefined;
  for (let page = 0; page < MOST_PAGES; page++) {
    const answer = (await ask(app, 'tools/list', cursor ? { cursor } : {}, true)) as ToolPage | undefined;
    found.push(...(answer?.tools || []));
    cursor = answer?.nextCursor;
    if (!cursor) break;
  }
  lists.set(app.id, { at: Date.now(), tools: found });
  return found;
}

export const call = (app: ConnectedApp, name: string, given: unknown, isSafe = false) =>
  ask(app, 'tools/call', { name, arguments: given || {} }, isSafe) as Promise<ToolAnswer | undefined>;
