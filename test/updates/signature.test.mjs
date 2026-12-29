import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const INSTALLER = path.resolve(import.meta.dirname, '../../install.sh');
const skip = process.platform === 'darwin' && process.arch === 'arm64' ? false : 'Installs the Mac app';
const { privateKey, publicKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
const stranger = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' }).privateKey;
const script = fs
  .readFileSync(INSTALLER, 'utf8')
  .replace(/PUBLIC_KEY='[^']+'/, `PUBLIC_KEY='${publicKey.export({ type: 'spki', format: 'pem' }).trim()}'`);

const STAND_INS = {
  pkill: 'exit 0',
  pgrep: 'test -f "$HOME/is-open"',
  launchctl: 'exit 0',
  sleep: 'exit 0',
  open: 'if [ -f "$HOME/tried" ]; then touch "$HOME/is-open"; else touch "$HOME/tried"; fi',
};

function useStandIns(folder) {
  const tools = path.join(folder, 'tools');
  fs.mkdirSync(tools);
  for (const [name, action] of Object.entries(STAND_INS))
    fs.writeFileSync(path.join(tools, name), `#!/bin/bash\necho "${name} $*" >> "$HOME/calls"\n${action}\n`, {
      mode: 0o755,
    });
  return `${tools}:${process.env.PATH}`;
}

function install(signWith, more = {}) {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'brok-install-'));
  try {
    fs.mkdirSync(path.join(folder, 'made/Brok.app'), { recursive: true });
    fs.writeFileSync(path.join(folder, 'made/Brok.app/new'), 'new');
    const backend = path.join(folder, 'made/Brok.app/Contents/Resources/backend');
    fs.mkdirSync(backend, { recursive: true });
    fs.writeFileSync(path.join(backend, 'version.json'), '{"version":"0.4.0"}');
    fs.mkdirSync(path.join(folder, 'Apps/Brok.app'), { recursive: true });
    fs.writeFileSync(path.join(folder, 'Apps/Brok.app/old'), 'old');
    const zip = path.join(folder, 'Brok.zip');
    execFileSync('/usr/bin/ditto', ['-c', '-k', '--keepParent', path.join(folder, 'made/Brok.app'), zip]);
    if (signWith) fs.writeFileSync(`${zip}.sig`, crypto.sign('sha256', fs.readFileSync(zip), signWith));
    const env = {
      PATH: useStandIns(folder),
      HOME: folder,
      BROK_ZIP_URL: `file://${zip}`,
      BROK_DEST: path.join(folder, 'Apps'),
      BROK_NO_OPEN: '1',
      ...more,
    };
    const { status, stdout } = spawnSync('/bin/bash', ['-c', script], {
      env,
      encoding: 'utf8',
      input: '',
      timeout: 20_000,
      detached: true,
    });
    const calls = fs.existsSync(path.join(folder, 'calls'))
      ? fs.readFileSync(path.join(folder, 'calls'), 'utf8').split('\n')
      : [];
    return {
      status,
      stdout,
      calls,
      installed: fs.readdirSync(path.join(folder, 'Apps/Brok.app')).filter(name => name !== 'Contents'),
    };
  } finally {
    fs.rmSync(folder, { recursive: true, force: true });
  }
}

test('a download signed by someone else is not installed', { skip }, () => {
  const { status, stdout, installed } = install(stranger);
  assert.equal(status, 1);
  assert.match(stdout, /not signed by Brok/);
  assert.deepEqual(installed, ['old']);
});

test('an old version dressed up as a new one is not installed', { skip }, () => {
  const { status, stdout, installed } = install(privateKey, { BROK_VERSION: '9.9.9' });
  assert.equal(status, 1);
  assert.match(stdout, /not version 9\.9\.9/);
  assert.deepEqual(installed, ['old']);
  assert.ok(install(privateKey, { BROK_VERSION: '0.4.0' }).installed.includes('new'));
});

test('a download without a signature is not installed', { skip }, () => {
  const { status, stdout, installed } = install(null);
  assert.equal(status, 1);
  assert.match(stdout, /no signature/);
  assert.deepEqual(installed, ['old']);
});

test('a download signed by Brok is installed', { skip }, () => {
  assert.deepEqual(install(privateKey).installed, ['new']);
});

test('an update opens Brok again, also when the first try does nothing', { skip }, () => {
  const { status, stdout, calls, installed } = install(privateKey, { BROK_UPDATE: '1' });
  assert.equal(status, 0);
  assert.deepEqual(installed, ['new']);
  assert.match(stdout, /up to date/);
  assert.equal(calls.filter(call => call.startsWith('open ')).length, 2);
  assert.doesNotMatch(stdout, /did not open/);
});
