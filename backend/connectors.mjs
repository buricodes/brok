// Connectors = the MCP servers Claude Code already has for this user (claude.ai connectors, plugins, user MCP).
// Read from `claude mcp list` (cached) and shown in Brok's Connect Apps.
import { execFile } from 'node:child_process';

import * as Config from './config.mjs';

let cache = { at: 0, servers: [] };
let inflight = null;
function parse(out) {
  return out
    .split('\n')
    .map(l => l.match(/^(.+?): (\S+)(?: \((\w+)\))? - (.+)$/))
    .filter(Boolean)
    .map(m => ({
      name: m[1].replace(/^claude\.ai /, '').replace(/^plugin:[^:]+:/, ''),
      id: m[1],
      url: m[2],
      type: (m[3] || 'http').toLowerCase(),
      connected: /Connected/.test(m[4]),
      needsAuth: /authentication/i.test(m[4]),
      source: m[1].startsWith('claude.ai') ? 'claude.ai' : m[1].startsWith('plugin:') ? 'plugin' : 'user',
    }));
}
export function list() {
  if (!Config.claudeBin()) return cache.servers;
  if (Date.now() - cache.at > 5 * 60_000 && !inflight) {
    inflight = new Promise(res =>
      execFile(
        Config.claudeBin(),
        ['mcp', 'list'],
        { env: { ...process.env, CLAUDECODE: '', ...Config.agentEnv() }, timeout: 60_000 },
        (err, out) => {
          if (!err || out) cache = { at: Date.now(), servers: parse(String(out)) };
          inflight = null;
          res();
        },
      ),
    );
  }
  return cache.servers;
}
export const ready = () => inflight ?? Promise.resolve();
list();
