import fs from 'node:fs';
import path from 'node:path';
import type { McpAnswer } from '../../lib/mcpServer.ts';
import { noteLinksOnPage } from '../approvals/index.ts';
import * as Computers from '../computers/index.ts';
import * as Logins from '../logins/index.ts';
import { blockedTools } from '../plugins/index.ts';
import { WORK } from '../skills/index.ts';
import { startDriver } from './driver.ts';
import { withPage } from './page.ts';
import { beforeStep } from './lastStep.ts';
import { checkSavedFile } from './savedFile.ts';
import { doSteps, STEPS_TOOL, stepsIn } from './steps.ts';
import type { BrowserTool, Driver, Given, Seen } from './types.ts';

const REST_AFTER_MS = 60_000;
const CHECK_AGAIN_MS = 30_000;
const NOWHERE = { port: 1, headers: {} };
const NEVER_OFFERED = /^browser_run_code/;
const STOPPED = 'Stopped, so nothing more was done in the browser.';
const NO_COMPUTER =
  'Your computer could not start, so there is no browser now. Carry on with your other tools, or tell the user that Docker has to be open for it.';
const IN_USE =
  'Brok is using your browser for a moment, for something the user approved. Wait a minute, then carry on.';

interface Session {
  port: number;
  driver: Promise<Driver>;
  seen: Seen;
  typed: boolean;
  checkedAt: number;
  rest?: NodeJS.Timeout;
}

const sessions = new Map<string, Session>();
let tools: Promise<BrowserTool[]> | null = null;
const testPort = Number(process.env.BROK_BROWSER_PORT) || 0;

function folderOf(agentId: string) {
  const folder = path.join(WORK, agentId);
  fs.mkdirSync(folder, { recursive: true });
  return folder;
}

async function readTools() {
  fs.mkdirSync(WORK, { recursive: true });
  const driver = await startDriver({ ...NOWHERE, folder: WORK });
  try {
    const offered = await driver.list();
    return [STEPS_TOOL, ...offered.filter(({ name }) => !NEVER_OFFERED.test(name))];
  } finally {
    driver.stop();
  }
}

export function listTools() {
  tools ??= readTools().catch(error => {
    tools = null;
    throw error;
  });
  return tools;
}

export function close(agentId: string) {
  const session = sessions.get(agentId);
  if (!session) return;
  sessions.delete(agentId);
  clearTimeout(session.rest);
  session.driver.then(driver => driver.stop()).catch(() => {});
}

async function openSession(agentId: string): Promise<Session> {
  const known = sessions.get(agentId);
  const isFresh = !!known && Date.now() - known.checkedAt < CHECK_AGAIN_MS;
  if (isFresh && !(await known.driver).isOver()) return known;
  const port = testPort || (await Computers.ensure(agentId))?.cdp;
  if (!port) throw new Error(NO_COMPUTER);
  const open = sessions.get(agentId);
  if (open?.port === port && !(await open.driver).isOver()) {
    open.checkedAt = Date.now();
    return open;
  }
  close(agentId);
  const headers = Computers.headersFor(port);
  const driver = startDriver({ port, headers, folder: folderOf(agentId) });
  const session = { port, driver, seen: { page: null, address: null }, typed: false, checkedAt: Date.now() };
  sessions.set(agentId, session);
  driver.catch(() => {
    if (sessions.get(agentId) === session) sessions.delete(agentId);
  });
  return session;
}

function restLater(agentId: string, session: Session) {
  clearTimeout(session.rest);
  session.rest = setTimeout(() => {
    if (Computers.isBusy(agentId)) return restLater(agentId, session);
    if (sessions.get(agentId) === session) close(agentId);
  }, REST_AFTER_MS);
  session.rest.unref();
}

export async function callTool(
  agentId: string,
  name: string,
  given: Given,
  signal?: AbortSignal,
): Promise<McpAnswer | null> {
  if (!(await listTools()).some(tool => tool.name === name)) return null;
  const steps = name === STEPS_TOOL.name ? stepsIn(given) : null;
  const blocked = steps?.find(({ tool }) => blockedTools(agentId).includes(`mcp__browser__${tool}`));
  if (blocked) throw new Error(`The user switched ${blocked.tool} off for you.`);
  const session = await openSession(agentId);
  clearTimeout(session.rest);
  const driver = await session.driver;
  const stop = () => {
    if (sessions.get(agentId) === session) close(agentId);
  };
  signal?.addEventListener('abort', stop, { once: true });
  const run = async (tool: string, input: Given) => {
    if (signal?.aborted) throw new Error(STOPPED);
    if (Logins.typing(agentId)) throw new Error(IN_USE);
    checkSavedFile(input, folderOf(agentId));
    const failed = await beforeStep({ agentId, driver, typed: session.typed }, tool, input);
    if (signal?.aborted) throw new Error(STOPPED);
    const answer = failed ?? (await driver.call(tool, input));
    const seen = withPage(tool, folderOf(agentId), answer, input);
    if (/^browser_(type|fill_form)$/.test(tool)) session.typed = true;
    if (/^browser_navigate/.test(tool)) session.typed = false;
    session.seen = {
      page: seen.page ?? session.seen.page,
      address: seen.address ?? session.seen.address,
    };
    if (seen.page) noteLinksOnPage(agentId, seen.page, session.seen.address ?? '');
    if (seen.answer.isError) session.checkedAt = 0;
    return seen;
  };
  try {
    if (!steps) return (await run(name, given)).answer;
    const look = () => run('browser_snapshot', {});
    return await doSteps({
      steps,
      seen: session.seen,
      look,
      run: ({ tool, given: input }) => run(tool, input),
    });
  } finally {
    signal?.removeEventListener('abort', stop);
    if (sessions.get(agentId) === session) restLater(agentId, session);
  }
}
