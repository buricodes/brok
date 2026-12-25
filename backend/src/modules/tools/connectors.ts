import { execFile } from 'node:child_process';
import * as Config from '../../config/config.ts';
import type { Connector } from './types.ts';

const KEEP_MS = 5 * 60_000;
const LONGEST_WAIT_MS = 60_000;
const LINE = /^(.+?): (\S+)(?: \((\w+)\))? - (.+)$/;

let kept: { at: number; servers: Connector[] } = { at: 0, servers: [] };
let reading: Promise<void> | null = null;

function sourceOf(id: string): Connector['source'] {
  if (id.startsWith('claude.ai')) return 'claude.ai';
  return id.startsWith('plugin:') ? 'plugin' : 'user';
}
function connectorIn(line: string): Connector[] {
  const found = LINE.exec(line);
  if (!found) return [];
  const [, id, url, type, state] = found as unknown as [string, string, string, string?, string?];
  return [
    {
      name: id.replace(/^claude\.ai /, '').replace(/^plugin:[^:]+:/, ''),
      id,
      url,
      type: (type || 'http').toLowerCase(),
      connected: /Connected/.test(state!),
      needsAuth: /authentication/i.test(state!),
      source: sourceOf(id),
    },
  ];
}

function readConnectors(claude: string) {
  const env = { ...process.env, CLAUDECODE: '', ...Config.agentEnv() };
  return new Promise<void>(resolve =>
    execFile(claude, ['mcp', 'list'], { env, timeout: LONGEST_WAIT_MS }, (error, output) => {
      if (!error || output)
        kept = { at: Date.now(), servers: String(output).split('\n').flatMap(connectorIn) };
      reading = null;
      resolve();
    }),
  );
}

export function list(): Connector[] {
  const claude = Config.claudeBin();
  if (claude && Date.now() - kept.at > KEEP_MS && !reading) reading = readConnectors(claude);
  return kept.servers;
}
export const ready = () => reading ?? Promise.resolve();
list();
