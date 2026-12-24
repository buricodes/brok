import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chatRow, useSandbox } from './sandbox.mjs';

const BACKEND = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../backend');
const NOWHERE = 'http://127.0.0.1:1';

export const TEAM = {
  agents: {
    brok: { id: 'brok', name: 'Brok', kind: 1 },
    nova: { id: 'nova', name: 'Nova', kind: 1, purpose: 'Finds the news' },
    room: { id: 'room', name: 'Launch', kind: 2, members: ['brok', 'nova'] },
  },
  settings: { mainAgentId: 'brok', firstName: 'Sam' },
  transcripts: {
    brok: [
      chatRow('row1', { kind: 'message', role: 'user', content: 'Hello Brok' }),
      chatRow('row2', { kind: 'message', role: 'assistant', content: 'Hello **Sam**' }),
    ],
    nova: [],
    room: [],
  },
};

export async function startBrok(port, database = TEAM, settings = {}, config = {}) {
  const sandbox = useSandbox({
    BROK_PORT: String(port),
    BROK_HOOK_PORT: String(port + 1),
    BROK_NOTCH_URL: NOWHERE,
    BROK_CLAUDE: '/usr/bin/false',
    ...settings,
  });
  process.env.BROK_LOG = path.join(sandbox.folder, 'calls.log');
  process.env.FAKE_CLAUDE_LOG = path.join(sandbox.folder, 'claude.log');
  sandbox.writeDatabase(database);
  sandbox.writeConfig({ boxes: false, setupDone: true, agentMode: 'claude', ...config });
  const child = spawn(process.execPath, ['server.mjs'], {
    cwd: BACKEND,
    stdio: ['ignore', 'ignore', 'pipe'],
  });
  const problems = [];
  child.stderr.on('data', data => problems.push(String(data)));
  const url = `http://127.0.0.1:${port}`;
  for (let tries = 0; tries < 100; tries++) {
    if (await fetch(`${url}/brok/providers`).catch(() => null)) break;
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  return {
    url,
    problems,
    get: address => fetch(url + address),
    post: (address, body = {}) =>
      fetch(url + address, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      }),
    stop: async () => {
      const ended = new Promise(resolve => child.once('exit', resolve));
      child.kill();
      await ended;
    },
  };
}
