#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

const given = process.argv.slice(2);
const folder = process.env.CLAUDE_CONFIG_DIR || path.join(process.env.HOME, '.claude');
const person = path.join(folder, 'person.json');
const waitingLogin = path.join(process.env.BROK_DATA, 'next-login.json');
const read = file => (fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null);
const tell = text => process.stdout.write(text);
const calls = path.join(process.env.BROK_DATA, 'claude-calls.txt');
fs.appendFileSync(calls, `${path.basename(folder)} ${given.join(' ')} [${process.env.CLAUDECODE}]\n`);

const COMMANDS = {
  status: () => {
    const known = read(person);
    if (known?.broken) tell('not json');
    else tell(JSON.stringify(known?.status ?? { loggedIn: false }));
  },
  login: () => {
    const next = read(waitingLogin);
    if (next?.waits) setTimeout(() => {}, 60_000);
    else if (next) fs.writeFileSync(person, JSON.stringify(next));
  },
  logout: () => fs.rmSync(person, { force: true }),
};

if (given[0] === 'auth') COMMANDS[given[1]]();
if (given.includes('/usage')) tell(JSON.stringify({ result: read(person)?.usage ?? '' }));
