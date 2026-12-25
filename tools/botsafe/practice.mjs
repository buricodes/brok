import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import { copyNamed, DATABASE, readJson } from './places.mjs';

const BACKEND = path.resolve(import.meta.dirname, '../../backend');
const PORT = process.env.PRACTICE_PORT || '9980';
const NOWHERE = 'http://127.0.0.1:1';

function makeHarmless(data) {
  const file = path.join(data, DATABASE);
  const database = readJson(file);
  for (const routine of Object.values(database.routines))
    Object.assign(routine, { enabled: false, isEnabled: false });
  const empty = {
    emailAccounts: [],
    apps: {},
    later: {},
    watches: {},
    apiKeys: { team: '', bots: {} },
    gfiles: {},
    signins: [],
  };
  const today = new Date().toDateString();
  Object.assign(database, empty, { lastBriefDay: today, lastIdeasDay: today, lastAutoBackup: Date.now() });
  database.control = { ...database.control, pausedAll: true };
  fs.writeFileSync(file, JSON.stringify(database));
  const settings = path.join(data, 'config.json');
  const changes = { boxes: false, useChrome: false, claudeConfigDir: '', mcpServers: {} };
  fs.writeFileSync(settings, JSON.stringify({ ...readJson(settings), ...changes }));
}

const copy = copyNamed(process.argv[2]);
const place = fs.mkdtempSync(path.join(os.tmpdir(), 'brok-practice-'));
const home = path.join(place, 'home');
const data = path.join(place, 'data');
fs.mkdirSync(home);
execFileSync('/bin/cp', ['-cRp', path.join(copy, 'data'), data]);
makeHarmless(data);

const brok = spawn(process.execPath, ['server.mjs'], {
  cwd: BACKEND,
  stdio: ['ignore', 'ignore', 'inherit'],
  env: {
    PATH: process.env.PATH,
    HOME: home,
    TMPDIR: os.tmpdir(),
    BROK_DATA: data,
    BROK_KEYS_FILE: path.join(place, 'keys.json'),
    BROK_WITHOUT_KEY: '1',
    BROK_PORT: PORT,
    BROK_HOOK_PORT: String(Number(PORT) + 1),
    BROK_CLAUDE: '/usr/bin/false',
    BROK_NOTCH_URL: NOWHERE,
    BROK_LOG: path.join(place, 'calls.log'),
  },
});
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => brok.kill());
brok.on('exit', () => {
  fs.rmSync(place, { recursive: true, force: true });
  process.exit(0);
});
console.log(`Practice Brok: http://127.0.0.1:${PORT}/brok/app (Control C stops it and removes the copy)`);
