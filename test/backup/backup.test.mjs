import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { TEAM } from '../helpers/brok.mjs';

const home = fs.mkdtempSync(path.join(os.tmpdir(), 'brok-backup-'));
const data = path.join(home, 'data');
Object.assign(process.env, { HOME: home, BROK_DATA: data, BROK_KEYS_FILE: path.join(home, 'keys.json') });
fs.mkdirSync(path.join(data, 'bots/nova'), { recursive: true });
fs.writeFileSync(path.join(data, 'brok-db.json'), JSON.stringify(TEAM));
fs.writeFileSync(path.join(data, 'bots/nova/notes.md'), 'What Nova knows');
const Backup = await import('../../backend/src/modules/backup/index.ts');
test.after(() => fs.rmSync(home, { recursive: true, force: true }));

test('a backup opens again with everything a Bot is', async () => {
  const { file } = await Backup.exportTo('long enough');
  const opened = path.join(home, 'opened.tgz');
  await Backup.unlock(file, 'long enough', opened);
  const out = path.join(home, 'out');
  fs.mkdirSync(out);
  execFileSync('/usr/bin/tar', ['-xzf', opened, '-C', out]);
  assert.equal(fs.readFileSync(path.join(out, 'data/bots/nova/notes.md'), 'utf8'), 'What Nova knows');
  const saved = JSON.parse(fs.readFileSync(path.join(out, 'data/brok-db.json')));
  assert.equal(saved.agents.nova.purpose, 'Finds the news');
});

test('a wrong password, a damaged file and another kind of file are refused', async () => {
  const { file } = await Backup.exportTo('long enough');
  const to = path.join(home, 'no.tgz');
  await assert.rejects(Backup.unlock(file, 'not this one', to), /Wrong password/);
  const bytes = fs.readFileSync(file);
  bytes[60] ^= 1;
  fs.writeFileSync(file, bytes);
  await assert.rejects(Backup.unlock(file, 'long enough', to), /damaged/);
  fs.writeFileSync(file, 'hello');
  await assert.rejects(Backup.unlock(file, 'long enough', to), /not a Brok backup/);
});
