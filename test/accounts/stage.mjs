import fs from 'node:fs';
import path from 'node:path';
import { useSandbox } from '../helpers/sandbox.mjs';

const CLAUDE = path.join(import.meta.dirname, 'stand-in-claude.mjs');
const HIDDEN = value => (value ? `ends ${String(value).slice(-4)}` : value);

export async function setAccountsStage(database = {}) {
  const box = useSandbox({ BROK_CLAUDE: CLAUDE });
  const accountsFolder = path.join(box.folder, 'claude-accounts');
  const folderOf = id => {
    if (id === 'default') return path.join(process.env.HOME, '.claude');
    return id === 'legacy' ? path.join(box.folder, 'older') : path.join(accountsFolder, id);
  };
  const signIn = (id, status, usage) => {
    fs.mkdirSync(folderOf(id), { recursive: true });
    fs.writeFileSync(path.join(folderOf(id), 'person.json'), JSON.stringify({ status, usage }));
  };
  box.writeDatabase({
    agents: {
      brok: { id: 'brok', name: 'Brok', kind: 1 },
      nova: { id: 'nova', name: 'Nova', kind: 1 },
      scone: { id: 'scone', name: 'Scone', kind: 1 },
      room: { id: 'room', name: 'Launch', kind: 2, members: ['nova'] },
    },
    settings: { mainAgentId: 'brok' },
    ...database,
  });
  fs.writeFileSync(path.join(box.folder, 'claude-calls.txt'), '');
  const savedKeys = () => {
    if (!fs.existsSync(process.env.BROK_KEYS_FILE)) return {};
    const all = JSON.parse(fs.readFileSync(process.env.BROK_KEYS_FILE, 'utf8'));
    return Object.fromEntries(Object.entries(all).map(([name, key]) => [name, HIDDEN(key)]));
  };
  const claudeCalls = () => {
    const file = path.join(box.folder, 'claude-calls.txt');
    const lines = fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).sort();
    fs.writeFileSync(file, '');
    return lines;
  };
  const filesOf = id => {
    const folder = folderOf(id);
    if (!fs.existsSync(folder)) return null;
    return fs
      .readdirSync(folder, { recursive: true })
      .filter(name => fs.statSync(path.join(folder, name)).isFile())
      .sort();
  };
  const steady = text =>
    text
      .replaceAll(box.folder, '/data')
      .replace(/\b(acct|key)_[a-z0-9]{12,}\b/g, '$1_id')
      .replace(/"(at|addedAt)":\d{13}/g, '"$1":1');
  return { ...box, accountsFolder, folderOf, signIn, savedKeys, claudeCalls, filesOf, steady };
}

export const saidBy = async work => {
  try {
    return { answer: await work() };
  } catch (error) {
    return { error: error.message };
  }
};

export function useStandInServices(answerOf) {
  const realFetch = globalThis.fetch;
  const asked = [];
  globalThis.fetch = async (address, options = {}) => {
    const { host, pathname, search } = new URL(address);
    if (/^127\.0\.0\.1:/.test(host)) return realFetch(address, options);
    const headers = Object.entries(options.headers || {}).map(([name, value]) =>
      name === 'anthropic-version' ? `${name} ${value}` : `${name} ${HIDDEN(value)}`,
    );
    asked.push(`${host}${pathname}${search} ${headers.join(', ')}`);
    const answer = answerOf(host, pathname);
    if (!answer) throw new Error('fetch failed');
    return typeof answer === 'number'
      ? new Response('no', { status: answer })
      : new Response(JSON.stringify(answer));
  };
  return asked;
}
