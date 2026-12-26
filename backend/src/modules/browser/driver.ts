import { spawn } from 'node:child_process';
import readline from 'node:readline';
import { inBackend } from '../../lib/backendFolder.ts';
import type { McpAnswer } from '../../lib/mcpServer.ts';
import type { BrowserTool, Driver } from './types.ts';

const PLAYWRIGHT = inBackend('node_modules/@playwright/mcp/cli.js');
const SETTLE_MS = 250;
const START_MS = 20_000;
const CALL_MS = 5 * 60_000;
const TOOK_TOO_LONG =
  'That took too long in the browser, so it was stopped. Look at the page before you go on.';
const WENT_AWAY = 'The browser tools stopped. Try the step again.';

interface Reply {
  id?: number;
  result?: unknown;
  error?: { message?: string };
}
interface Waiting {
  resolve: (result: unknown) => void;
  reject: (error: Error) => void;
}
interface Place {
  port: number;
  headers: Record<string, string>;
  folder: string;
}

const argumentsFor = ({ port, headers }: Place) => [
  PLAYWRIGHT,
  ...['--cdp-endpoint', `http://127.0.0.1:${port}`],
  ...Object.entries(headers).flatMap(([name, value]) => ['--cdp-header', `${name}: ${value}`]),
  ...['--caps', 'vision,pdf'],
  ...['--codegen', 'none'],
  ...['--timeout-settle', String(SETTLE_MS)],
  '--ignore-roots',
];

function readReply(line: string): Reply | null {
  try {
    return JSON.parse(line);
  } catch {
    return null;
  }
}

export async function startDriver(place: Place): Promise<Driver> {
  const env = { PATH: process.env.PATH, HOME: process.env.HOME, ELECTRON_RUN_AS_NODE: '1' };
  const child = spawn(process.execPath, argumentsFor(place), {
    cwd: place.folder,
    env,
    stdio: ['pipe', 'pipe', 'ignore'],
  });
  const waiting = new Map<number, Waiting>();
  let lastId = 0;
  let isOver = false;

  function end(why: unknown = WENT_AWAY) {
    isOver = true;
    const message = typeof why === 'string' ? why : WENT_AWAY;
    for (const { reject } of waiting.values()) reject(new Error(message));
    waiting.clear();
  }
  child.on('error', end);
  child.on('exit', end);
  child.stdin.on('error', end);
  readline.createInterface({ input: child.stdout }).on('line', line => {
    const reply = readReply(line);
    const asked = waiting.get(reply?.id ?? 0);
    if (!reply || !asked) return;
    waiting.delete(reply.id!);
    if (reply.error) asked.reject(new Error(reply.error.message || WENT_AWAY));
    else asked.resolve(reply.result);
  });

  const write = (message: object) => child.stdin.write(JSON.stringify({ jsonrpc: '2.0', ...message }) + '\n');
  function giveUp() {
    end(TOOK_TOO_LONG);
    child.kill();
  }
  function ask(method: string, params: object, limit = START_MS) {
    if (isOver) return Promise.reject(new Error(WENT_AWAY));
    const timer = setTimeout(giveUp, limit);
    const answer = new Promise<unknown>((resolve, reject) => {
      lastId += 1;
      waiting.set(lastId, { resolve, reject });
      write({ id: lastId, method, params });
    });
    return answer.finally(() => clearTimeout(timer));
  }

  const clientInfo = { name: 'Brok', version: '1.0' };
  await ask('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo });
  write({ method: 'notifications/initialized' });
  return {
    list: async () => ((await ask('tools/list', {})) as { tools: BrowserTool[] }).tools,
    call: (name, given) => ask('tools/call', { name, arguments: given }, CALL_MS) as Promise<McpAnswer>,
    stop: () => void child.kill(),
    isOver: () => isOver,
  };
}
