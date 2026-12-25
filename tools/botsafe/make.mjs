import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { COPIES, DATABASE, filesIn, LIVE, LIVE_FILES, readJson } from './places.mjs';

const DATA = [
  DATABASE,
  'config.json',
  'dictation.json',
  'bots',
  'uploads',
  'day',
  'meetings',
  'meeting-audio',
  'looks',
  'links',
  'lighter',
  'pages',
  'icons',
  'apps.enc',
  'logins.enc',
  'signins.enc',
  'google.enc',
];
const FILES = ['library', 'generated', 'screens', 'teams'];

function clone(from, to) {
  if (!fs.existsSync(from)) return;
  fs.mkdirSync(path.dirname(to), { recursive: true });
  execFileSync('/bin/cp', ['-cRp', from, to]);
}
function fingerprint(file) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256');
    fs.createReadStream(file)
      .on('data', data => hash.update(data))
      .on('end', () => resolve(hash.digest('hex')))
      .on('error', reject);
  });
}

process.umask(0o077);
const name = process.argv[2] || '';
const target = path.join(COPIES, name);
if (!/^[\w.-]+$/.test(name)) throw new Error('Give the copy a name, such as before-settings-2027-01-02');
if (fs.existsSync(target)) throw new Error('A copy with that name is already there. Nothing was changed.');

for (const one of DATA) clone(path.join(LIVE, one), path.join(target, 'data', one));
for (const one of FILES) clone(path.join(LIVE_FILES, one), path.join(target, 'Brok', one));
const accounts = path.join(LIVE, 'claude-accounts');
for (const account of fs.existsSync(accounts) ? fs.readdirSync(accounts) : [])
  clone(
    path.join(accounts, account, 'projects'),
    path.join(target, 'data/claude-accounts', account, 'projects'),
  );

const prints = {};
for (const file of filesIn(target)) prints[path.relative(target, file)] = await fingerprint(file);
fs.writeFileSync(path.join(target, 'checksums.json'), JSON.stringify(prints, null, 1));
const bots = Object.keys(readJson(path.join(target, 'data', DATABASE)).agents).length;
console.log(`Saved ${bots} Bots and ${Object.keys(prints).length} files in ${target}`);
